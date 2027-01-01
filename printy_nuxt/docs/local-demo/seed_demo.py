"""
Demo seed for local testing: users for every role, two priced public shops,
quote requests, quotes, payments and Job Tickets across the lifecycle.
Run: SECRET_KEY=... DEBUG=1 DJANGO_SETTINGS_MODULE=config.settings_sqlite \
     python manage.py shell -c "exec(open('seed_demo.py').read())"
"""
import datetime as dt
import io

from django.core.files.base import ContentFile
from django.utils import timezone
from decimal import Decimal

from accounts.models import User, UserProfile
from inventory.models import Machine, Paper
from pricing.choices import ChargeUnit, FinishingBillingBasis, FinishingSideMode
from pricing.models import FinishingRate, PrintingRate
from pricing.models import PlatformFeePolicy
from quotes.models import Quote, QuoteFinancialSplit, QuoteRequest
from quotes.choices import QuoteOfferStatus, QuoteStatus
from jobs.models import ManagedJob
from payments.models import Payment
from shops.models import Shop

PASSWORDS = {
    "admin": "PrintyAdmin2026!",
    "buyer": "PrintyBuyer2026!",
    "manager": "PrintyManager2026!",
    "printer": "PrintyPrinter2026!",
}


def photo_jpeg(initials: str) -> ContentFile:
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (240, 240), (23, 43, 54))
    d = ImageDraw.Draw(img)
    d.ellipse((40, 40, 200, 200), fill=(214, 66, 37))
    d.text((95, 105), initials, fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return ContentFile(buf.getvalue())


def make_user(email, password, role, name, **profile):
    user = User.objects.filter(email=email).first()
    if user is None:
        user = User.objects.create_user(email=email, password=password, role=role, name=name)
    user.set_password(password)
    user.name = name
    user.role = role
    user.save()
    defaults = {k: v for k, v in profile.items()}
    UserProfile.objects.update_or_create(user=user, defaults=defaults)
    return user


def priced_shop(owner, name, slug, city, area, single, double):
    shop = Shop.objects.filter(slug=slug).first()
    if shop is None:
        shop = Shop.objects.create(
            owner=owner,
            name=name,
            slug=slug,
            is_active=True,
            is_public=True,
            city=city,
            service_area=area,
            currency="KES",
        )
    shop.is_active = True
    shop.is_public = True
    shop.save(update_fields=["is_active", "is_public", "updated_at"])

    machine = Machine.objects.filter(shop=shop).first()
    if machine is None:
        machine = Machine.objects.create(
            shop=shop,
            name=f"{name} Digital Press",
            machine_type="digital",
            max_width_mm=320,
            max_height_mm=450,
            is_active=True,
        )

    for paper_kwargs in (
        dict(name=f"{name} 300gsm Gloss", sheet_size="SRA3", gsm=300, paper_type="GLOSS", category="gloss",
             buying_price=Decimal("1.00"), selling_price=Decimal("20.00"), width_mm=320, height_mm=450,
             is_active=True, is_default=True),
        dict(name=f"{name} 300gsm Art Card", sheet_size="SRA3", gsm=300, paper_type="COATED", category="artcard",
             buying_price=Decimal("1.20"), selling_price=Decimal("24.00"), width_mm=320, height_mm=450,
             is_active=True, is_default=False),
        dict(name=f"{name} 250gsm Matt", sheet_size="SRA3", gsm=250, paper_type="COATED", category="matt",
             buying_price=Decimal("0.90"), selling_price=Decimal("18.00"), width_mm=320, height_mm=450,
             is_active=True, is_default=False),
    ):
        Paper.objects.get_or_create(shop=shop, name=paper_kwargs["name"], defaults=paper_kwargs)

    # Sticker stock so the calculator's label_sticker product can price
    # (sticker usage requires TICTAC-category stock).
    Paper.objects.get_or_create(
        shop=shop,
        name=f"{name} Tictac Sticker 100gsm",
        defaults=dict(
            sheet_size="SRA3", gsm=100, paper_type="GLOSS", category="tictac",
            buying_price=Decimal("2.50"), selling_price=Decimal("55.00"),
            width_mm=320, height_mm=450, is_active=True, is_default=False,
            is_sticker_stock=True,
        ),
    )

    PrintingRate.objects.get_or_create(
        machine=machine, sheet_size="SRA3", color_mode="COLOR",
        defaults=dict(single_price=single, double_price=double, is_active=True, is_default=True),
    )
    PrintingRate.objects.get_or_create(
        machine=machine, sheet_size="SRA3", color_mode="BW",
        defaults=dict(single_price=Decimal("12.00"), double_price=Decimal("24.00"), is_active=True, is_default=False),
    )
    FinishingRate.objects.get_or_create(
        shop=shop, slug=f"cutting-{slug}",
        defaults=dict(name="Cutting", charge_unit=ChargeUnit.FLAT,
                      billing_basis=FinishingBillingBasis.FLAT_PER_JOB,
                      side_mode=FinishingSideMode.IGNORE_SIDES, price=Decimal("50.00"), is_active=True),
    )
    FinishingRate.objects.get_or_create(
        shop=shop, slug=f"matt-lamination-{slug}",
        defaults=dict(name="Matt lamination", charge_unit=ChargeUnit.FLAT,
                      billing_basis=FinishingBillingBasis.FLAT_PER_JOB,
                      side_mode=FinishingSideMode.IGNORE_SIDES, price=Decimal("120.00"), is_active=True),
    )
    return shop


print("== users ==")
admin = make_user("admin@printy.ke", PASSWORDS["admin"], "super_admin", "Printy Ops", is_staff_flag := {} and None or None) if False else make_user(
    "admin@printy.ke", PASSWORDS["admin"], "super_admin", "Printy Ops"
)
admin.is_staff = True
admin.is_superuser = True
admin.save()

mwangaza = make_user("mwangaza@printy.ke", PASSWORDS["buyer"], "client", "Mwangaza", city="Nairobi", address="Kilimani")
grace = make_user("grace@printy.ke", PASSWORDS["buyer"], "client", "Grace Wanjiru", city="Nairobi")

amina = make_user(
    "amina@printy.ke", PASSWORDS["manager"], "broker", "Amina Otieno",
    manager_verified=True,
    manager_public_opt_in=True,
    manager_speciality="Same-day business cards and flyers in Nairobi",
    manager_business_name="Otieno Print Management",
    manager_specialties=["business_card", "flyer", "booklet"],
    max_concurrent_jobs=5,
    manager_areas=["Westlands", "Kilimani", "CBD"],
    manager_years_in_print=6,
    manager_turnaround_hours=24,
    manager_availability="available",
    broker_profile_active=True,
    city="Nairobi",
)
if not amina.profile.manager_photo:
    amina.profile.manager_photo.save("amina.jpg", photo_jpeg("AO"), save=True)

joseph = make_user(
    "joseph@printy.ke", PASSWORDS["manager"], "broker", "Joseph Kimani",
    manager_verified=True,
    manager_public_opt_in=True,
    manager_speciality="Large format and events printing, countrywide",
    manager_business_name="Kimani Print Coordination",
    manager_specialties=["business_card", "flyer", "large_format", "label_sticker"],
    max_concurrent_jobs=5,
    manager_areas=["Westlands", "Karen"],
    manager_years_in_print=9,
    manager_turnaround_hours=48,
    manager_availability="available",
    broker_profile_active=True,
    city="Nairobi",
)
if not joseph.profile.manager_photo:
    joseph.profile.manager_photo.save("joseph.jpg", photo_jpeg("JK"), save=True)

njeri = make_user("rift@printy.ke", PASSWORDS["printer"], "production", "Njeri (Rift Digital)", city="Nakuru")
kilele_owner = make_user("kilele@printy.ke", PASSWORDS["printer"], "production", "Kilele Print Hub", city="Nairobi")

print("== shops ==")
rift = priced_shop(
    njeri, "Rift Digital", "rift-digital", "Nakuru", "Nakuru CBD, Nairobi deliveries",
    Decimal("35.00"), Decimal("70.00"),
)
kilele = priced_shop(
    kilele_owner, "Kilele Print Hub", "kilele-print-hub", "Nairobi", "Westlands, CBD",
    Decimal("38.00"), Decimal("76.00"),
)

print("== jobs ==")
now = timezone.now()


def job(title, client, manager, shop, status, payment, days, ref=None, receipt=None):
    # Idempotent: a rerun of the seed never duplicates tickets.
    if ref and ManagedJob.objects.filter(managed_reference=ref).exists():
        return ManagedJob.objects.get(managed_reference=ref)
    quote_request = QuoteRequest.objects.create(
        request_reference=ref,
        shop=shop,
        created_by=client,
        assigned_manager=manager,
        customer_name=client.name,
        customer_email=client.email,
        status=QuoteStatus.CLOSED if status == "completed" else QuoteStatus.ACCEPTED,
        request_snapshot={
            "calculator_inputs": {
                "product_type": "business_card",
                "quantity": 100,
                "finished_size": "90x55mm",
                "print_sides": "DUPLEX",
                "color_mode": "COLOR",
            },
            "request_details": {"location": "Nairobi"},
        },
    )
    quote = Quote.objects.create(
        quote_request=quote_request,
        shop=shop,
        created_by=shop.owner,
        status=QuoteOfferStatus.ACCEPTED,
        total=Decimal("738.00"),
    )
    job = ManagedJob.objects.create(
        title=title,
        source_quote_request=quote_request,
        source_quote=quote,
        client=client,
        broker=manager,
        assigned_shop=shop,
        created_by=client,
        status=status,
        payment_status=payment,
    )
    policy, _ = PlatformFeePolicy.objects.get_or_create(
        policy_version="printy-fees-v1",
        defaults=dict(name="Default Printy Fee Policy", is_active=True),
    )
    QuoteFinancialSplit.objects.get_or_create(
        quote=quote,
        defaults=dict(
            policy_used=policy,
            production_cost=Decimal("500.00"),
            manager_markup=Decimal("238.00"),
            broker_client_price=Decimal("738.00"),
            gross_margin=Decimal("238.00"),
            printer_side_fee=Decimal("45.00"),
            broker_margin_fee=Decimal("193.00"),
            printy_fee=Decimal("45.00"),
            fee_waived=False,
            shop_payout=Decimal("500.00"),
            broker_payout=Decimal("193.00"),
            client_total=Decimal("738.00"),
            max_allowed_client_price=Decimal("1107.00"),
            applied_markup_multiple=Decimal("0.4760"),
        ),
    )
    if ref:
        job.managed_reference = ref
        job.save(update_fields=["managed_reference"])
        if not job.source_quote_request.request_reference:
            job.source_quote_request.request_reference = ref
            job.source_quote_request.save(update_fields=["request_reference"])
    if receipt:
        Payment.objects.create(
            managed_job=job,
            payer=client,
            amount=Decimal("738.00"),
            expected_amount=Decimal("738.00"),
            status=Payment.STATUS_PAID,
            mpesa_receipt_number=receipt,
        )
    job.created_at = now - dt.timedelta(days=days)
    job.save(update_fields=["created_at"])
    return job


job("100 Business Cards · Matt lamination", mwangaza, amina, rift, "completed", "released", 6, "JT-0000-0008", "QKH7YT21MB")
job("250 Booklets · Njeri review", mwangaza, amina, kilele, "completed", "released", 4, "JT-0000-0009", "QKH7YT33MB")
job("1,000 Flyers · Grace order", grace, amina, rift, "completed", "confirmed", 2, "JT-0000-0010", "QKH7YT44MB")
job("500 Flyers · Mwangaza", mwangaza, joseph, rift, "in_production", "confirmed", 1, "JT-0000-0011", "QKH7YT55MB")
job("100 Business Cards · Admin preview", mwangaza, amina, rift, "in_production", "confirmed", 0, "JT-0000-0012", "QKH7YT66MB")
job("Label Stickers · Tictac 300", grace, joseph, kilele, "artwork_pending", "confirmed", 0, "JT-0000-0013", "QKH7YT77MB")
job("Letterheads · Conqueror A4", mwangaza, amina, kilele, "awaiting_payment", "pending", 0, "JT-0000-0014", None)
job("Large Format banner 3m", mwangaza, joseph, rift, "assigned", "pending", 0, "JT-0000-0015", None)

print("== payouts ==")
from jobs.models import ManagedJobPayout

for ref, status, amount in (
    ("JT-0000-0008", "released", "193.00"),
    ("JT-0000-0009", "released", "193.00"),
    ("JT-0000-0010", "released", "193.00"),
    ("JT-0000-0012", "on_hold", "193.00"),
):
    j = ManagedJob.objects.get(managed_reference=ref)
    if not ManagedJobPayout.objects.filter(managed_job=j, recipient=j.broker).exists():
        ManagedJobPayout.objects.create(
            managed_job=j, recipient=j.broker, recipient_role="broker",
            amount=Decimal(amount), status=status,
            release_reference="MP-2401" if status == "released" else "",
        )
for j in ManagedJob.objects.filter(assigned_shop__slug="rift-digital", status="completed"):
    if not ManagedJobPayout.objects.filter(managed_job=j, recipient_role="printer").exists():
        ManagedJobPayout.objects.create(
            managed_job=j, recipient=j.assigned_shop.owner, recipient_role="printer",
            amount=Decimal("500.00"), status="released", release_reference="MP-2402",
        )
j10 = ManagedJob.objects.get(managed_reference="JT-0000-0010")
j10.payment_status = "released"
j10.save(update_fields=["payment_status"])

# One fresh pending request so the manager pricing -> prepare -> send flow is testable.
if not QuoteRequest.objects.filter(request_reference="JT-0000-0016").exists():
    qr = QuoteRequest.objects.create(
        request_reference="JT-0000-0016",
        shop=rift,
        created_by=mwangaza,
        assigned_manager=amina,
        customer_name=mwangaza.name,
        customer_email=mwangaza.email,
        status=QuoteStatus.SUBMITTED,
        request_snapshot={
            "calculator_inputs": {
                "product_type": "booklet",
                "quantity": 200,
                "finished_size": "A5",
                "print_sides": "DUPLEX",
                "color_mode": "COLOR",
            },
            "request_details": {"location": "Nairobi, Kilimani"},
        },
    )
print("== summary ==")
print("users:", User.objects.count())
print("shops:", list(Shop.objects.values_list("name", flat=True)))
print("jobs:", ManagedJob.objects.count(), "completed:", ManagedJob.objects.filter(status="completed").count())
print("credentials: buyer mwangaza@printy.ke / PrintyBuyer2026! · manager amina@printy.ke / PrintyManager2026! · printer rift@printy.ke / PrintyPrinter2026! · admin admin@printy.ke / PrintyAdmin2026!")
