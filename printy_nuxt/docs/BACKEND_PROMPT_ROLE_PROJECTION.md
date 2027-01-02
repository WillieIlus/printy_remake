# Backend prompt: role projection and manager-reply visibility

Target: `WillieIlus/printy_api` (`main` at `78719f6` when written). Apply as one PR.
Frontend counterpart: `printy_nuxt` PRs #26, #27, #29–#31. Those frontend fallbacks
stay in place until this PR is live and verified, then can be removed.

Context: the Nuxt app sends `X-Printy-Active-Role` (`client` | `partner` | `production`
| `super_admin`) from the role switcher. Three endpoints ignore it today, so a
multi-role account can see the wrong list or the wrong ticket projection. Manager
replies also arrive without the manager's sender role, so the buyer ticket's `thread`
is missing them.

---

## 1. `GET /managed-jobs/` honours the active role and returns identity fields

File: `jobs/views.py`, `ManagedJobListView` (around line 769, currently uses `resolve_actor`).

Replace the class with:

```python
from accounts.services.roles import (
    ActiveRoleNotHeld,
    get_request_active_role_raw,
    validate_active_role,
)
from api.services.actor_serializer import select_actor_serializer
from jobs.job_codes import job_code


class ManagedJobListView(APIView):
    """Deprecated list. Scoped by the active role the caller holds (law 9.3)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        try:
            role = validate_active_role(user, get_request_active_role_raw(request))
        except ActiveRoleNotHeld as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)

        queryset = ManagedJob.objects.select_related(
            "assigned_shop", "client", "broker", "created_by",
            "source_quote", "source_quote_request",
        ).prefetch_related("job_files", "job_events")
        ordering = ("-operational_priority_level", "-created_at")

        if role == "super_admin":
            items = queryset.order_by(*ordering)
        elif role == "production":
            items = queryset.filter(
                Q(assigned_shop__owner=user) | Q(broker=user)
            ).distinct().order_by(*ordering)
        elif role == "partner":
            items = queryset.filter(broker=user).order_by(*ordering)
        else:  # "client" (buyer)
            items = queryset.filter(client=user).order_by(*ordering)

        rows = []
        for item in items:
            serializer = select_actor_serializer(
                "managed_job", user, default=ManagedJobSerializer,
                instance=item, active_role=role,
            )
            data = serializer(item, context={"request": request}).data
            # Identity fields the Nuxt list needs on every role's row. Without
            # them cards have no title, no link and no numeric deep-link target.
            code = job_code(item)
            data.update({
                "id": item.id,
                "code": code,
                "ticket_reference": code,
                "quote_request_reference": getattr(item.source_quote_request, "request_reference", "") or "",
                "managed_reference": item.managed_reference,
                "job_reference": item.managed_reference,
                "title": item.title,
            })
            rows.append(data)
        return Response(rows)
```

File: `api/services/actor_serializer.py`, `select_actor_serializer`. Add the parameter and
use it instead of the user's default role:

```python
def select_actor_serializer(model_name, user, default=None, instance=None, active_role=None):
    role = get_actor_role(user, active_role)   # was: get_actor_role(user)
    ...  # rest unchanged
```

Check: `get_actor_role(user, active_role)` already accepts a second argument (`accounts/services/roles.py:253`).

---

## 2. `GET /tickets/<reference>/` projects by the active role, not only by relationship

File: `api/ticket_views.py`. Replace `ticket_viewer_role` with a two-step version.
The access predicates are unchanged. The only change is that the caller's selected
role wins when the caller really holds it for this ticket.

```python
ACTIVE_ROLE_TO_TICKET_VIEWER = {
    "client": "buyer",
    "partner": "manager",
    "production": "printer",
    "super_admin": "admin",
}
_TICKET_VIEWER_PRECEDENCE = ("admin", "manager", "buyer", "printer")


def ticket_viewer_roles(*, user, quote_request, job) -> set[str]:
    """Every ticket projection this user legitimately holds for this ticket."""
    roles: set[str] = set()
    if not getattr(user, "is_authenticated", False):
        return roles
    if getattr(user, "is_staff", False) or getattr(user, "is_superuser", False):
        roles.add("admin")
    if (
        quote_request.assigned_manager_id == user.id
        or quote_request.created_by_manager_id == user.id
        or (job is not None and job.broker_id == user.id)
    ):
        roles.add("manager")
    try:
        calculator_quote = quote_request.manager_calculator_quote
    except ObjectDoesNotExist:
        calculator_quote = None
    if calculator_quote is not None and calculator_quote.manager_id == user.id:
        roles.add("manager")
    if (
        quote_request.created_by_id == user.id
        or quote_request.on_behalf_of_id == user.id
        or (job is not None and job.client_id == user.id)
    ):
        roles.add("buyer")
    if quote_request.shop_id and quote_request.shop.owner_id == user.id:
        roles.add("printer")
    if quote_request.quotes.filter(shop__owner=user).exists():
        roles.add("printer")
    if job is not None and job.assigned_shop_id and job.assigned_shop.owner_id == user.id:
        roles.add("printer")
    return roles


def ticket_viewer_role(*, user, quote_request, job, requested_role: str | None = None) -> str | None:
    roles = ticket_viewer_roles(user=user, quote_request=quote_request, job=job)
    if not roles:
        return None
    wanted = ACTIVE_ROLE_TO_TICKET_VIEWER.get(requested_role or "")
    if wanted in roles:
        return wanted
    # No usable active role: fall back to the existing precedence.
    return next(role for role in _TICKET_VIEWER_PRECEDENCE if role in roles)
```

In `JobTicketView.get` (same file), pass the header through. Invalid or unheld roles
return 403, matching `ManagedJobCardView`:

```python
from accounts.services.roles import (
    ActiveRoleNotHeld, get_request_active_role_raw, validate_active_role,
)

def get(self, request, reference):
    quote_request = resolve_job_ticket_request(reference)
    if quote_request is None:
        return Response({"detail": "Job ticket not found."}, status=status.HTTP_404_NOT_FOUND)
    try:
        requested = validate_active_role(request.user, get_request_active_role_raw(request))
    except ActiveRoleNotHeld as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
    job = canonical_managed_job_for_request(quote_request)
    viewer_role = ticket_viewer_role(
        user=request.user, quote_request=quote_request, job=job, requested_role=requested,
    )
    if viewer_role is None:
        return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
    return Response(build_job_ticket_payload(
        quote_request=quote_request, job=job, viewer_role=viewer_role, user=request.user,
    ))
```

Keep the existing guest branch (`?phone=` / `?email=`) exactly as it is. It runs only
when `request.user` is anonymous.

---

## 3. Manager replies are saved as manager replies

File: `api/workflow_views.py`, `ShopResponseReplyView.post` (around line 2982). Currently:

```python
sender_role=QuoteRequestMessage.SenderRole.SHOP,
```

Change to:

```python
sender_role=(
    QuoteRequestMessage.SenderRole.MANAGER
    if is_manager
    else QuoteRequestMessage.SenderRole.SHOP
),
```

Staff and shop-owner replies keep `SHOP`. Manager replies no longer fall out of the
buyer thread, which filters `sender_role__in=[CLIENT, MANAGER]` in
`api/ticket_views.py` (`_request_message_items`).

---

## 4. Backfill historical manager replies (data migration)

New migration in `quotes/migrations/` (next number). It only touches rows whose sender
is the request's manager:

```python
from django.db import migrations


def backfill_manager_replies(apps, schema_editor):
    QuoteRequestMessage = apps.get_model("quotes", "QuoteRequestMessage")
    QuoteRequest = apps.get_model("quotes", "QuoteRequest")
    managed = QuoteRequest.objects.filter(
        assigned_manager_id__isnull=False
    ) | QuoteRequest.objects.filter(created_by_manager_id__isnull=False)
    for qr in managed.distinct().iterator():
        manager_ids = {qr.assigned_manager_id, qr.created_by_manager_id} - {None}
        QuoteRequestMessage.objects.filter(
            quote_request_id=qr.id,
            sender_role="shop",
            sender_id__in=manager_ids,
        ).update(sender_role="manager")


class Migration(migrations.Migration):
    dependencies = [("quotes", "<previous_quotes_migration>")]
    operations = [migrations.RunPython(backfill_manager_replies, migrations.RunPython.noop)]
```

Replace `<previous_quotes_migration>` with the latest `quotes` migration on `main`.

---

## 5. Label manager replies for the buyer and printer

File: `jobs/messaging.py`, `sender_label`. It already handles `MANAGER` correctly, so
after items 3–4 no change is needed. Confirm with a test: a manager reply on a
pre-job request reads as "Your manager" in the buyer's `thread` and `sender_role` is
`manager`.

Open decision (ask the product owner, do not guess): `QUOTE_RESPONSE_SENT` messages
written with `SenderRole.SHOP` in `quotes/services_workflow.py` (lines ~1154, 1175,
1269, 1290) are currently hidden from the buyer thread. Should buyers see them? If yes,
add `SHOP` to the buyer filter in `_request_message_items`, and label rows with
`sender_role=SHOP` as "Your manager" only for pre-job requests. Shop identity stays
hidden (`_project_actor_role` already maps `shop` → `printer`).

---

## Tests to add (`api/tests/` or the app's `test_*.py`)

1. **List honours role.** A user holding `client` and `partner` gets only their buyer
   jobs with `X-Printy-Active-Role: client`, and only their managed jobs with
   `partner`. An unheld role returns 403.
2. **List identity fields.** Every role's row has `id`, `code`, `ticket_reference`,
   `managed_reference`, `title`.
3. **Ticket projection follows the header.** A user who is both buyer and manager of a
   ticket gets `viewer_role="manager"` with `partner`, `"buyer"` with `client`, and the
   default precedence with no header. A header naming a role the user does not hold on
   that ticket falls back to the precedence, not 403 (ticket access still requires
   some role).
4. **Manager reply reaches the buyer.** `POST` to the shop-response reply endpoint as
   the assigned manager, then `GET /tickets/<JT>/` as the buyer: the reply is in
   `thread` with `sender_role="manager"`.
5. **Backfill.** Seed a `shop`-role message from the assigned manager, run the
   migration, and confirm it is now `manager`. Messages from other shop users are
   unchanged.

Run: `.venv/bin/python -m pytest -q` (the full suite must stay green) and
`manage.py makemigrations --check --dry-run`.

---

## Acceptance (what the frontend will check live)

- Switching role in the app changes `GET /managed-jobs/` and `GET /tickets/<ref>/`
  output for a multi-role account.
- Every `/managed-jobs/` row includes `id`, `code`, `title`, `ticket_reference`.
- A manager's reply on a pre-job ticket appears in the buyer's ticket `thread` without
  the frontend fallback.
