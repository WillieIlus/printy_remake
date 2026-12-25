<template>
  <PublicShell>
    <div class="max-w-3xl py-8 sm:py-16">
      <p class="kicker">About Printy</p>
      <h1 class="mt-3 text-4xl font-semibold leading-tight tracking-[-.05em] text-ink">A managed way to get print work moving.</h1>
      <p class="mt-6 text-lg leading-8 text-muted">Printy brings a buyer's brief, a manager's coordination and a printer's production work into one clear journey, from quote to handover.</p>
      <div class="mt-10 grid gap-4 sm:grid-cols-2">
        <NuxtLink to="/quote" class="app-surface p-5"><p class="mini-label">For buyers</p><p class="mt-2 text-sm leading-6 text-muted">Review a quotation, share artwork, see what is happening and know what to do next.</p><p class="mt-3 text-xs font-bold text-action">Get a price</p></NuxtLink>
        <NuxtLink to="/auth/sign-up" class="app-surface p-5"><p class="mini-label">For print teams</p><p class="mt-2 text-sm leading-6 text-muted">Coordinate a brief, production status, quality checks and delivery without losing the hand-off.</p><p class="mt-3 text-xs font-bold text-action">Join Printy</p></NuxtLink>
      </div>
    </div>
  </PublicShell>
</template>
