<script setup lang="ts">
// The calculator has its own header and paper background, taken from the design.
const auth = useAuth()
</script>
<template>
  <div class="desk">
    <div class="page">
      <header class="topbar">
        <NuxtLink to="/"><img class="logo" src="/brand/printy-logo.svg" alt="Printy"></NuxtLink>
        <div class="right">
          <span class="live"><span class="dot" />Live estimate</span>
          <NuxtLink to="/track" class="link">Track a job</NuxtLink>
          <ClientOnly>
            <NuxtLink v-if="auth.user.value" :to="auth.home.value" class="btn btn-secondary">My workspace</NuxtLink>
            <NuxtLink v-else :to="{ path: '/auth/sign-in', query: { next: '/quote' } }" class="btn btn-secondary">Sign in</NuxtLink>
          </ClientOnly>
        </div>
      </header>
      <main><ClientOnly><PriceCalculator /></ClientOnly></main>
    </div>
  </div>
</template>
<style scoped>
.desk { min-height: 100vh; background: radial-gradient(1000px 520px at 88% -10%, #FDECE6 0%, transparent 62%), radial-gradient(800px 420px at -10% 28%, #F1EADB 0%, transparent 60%), #F6F4EE; font-family: "Aglet Sans", "Montserrat", ui-sans-serif, system-ui, sans-serif; color: #1C1814; }
.page { width: min(100%, 1180px); margin: 0 auto; padding: 20px 18px 44px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 12px 16px; border: 1px solid rgb(28 24 20 / .14); border-radius: 18px; background: #FDFBF4; box-shadow: var(--shadow-raised); }
.logo { height: 30px; width: auto; display: block; }
.right { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.live { display: inline-flex; align-items: center; gap: 7px; padding: 5px 10px; border: 1px solid rgb(47 191 113 / .35); border-radius: 9px; background: #EAF6EE; color: #186B43; font-size: 9.5px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; }
.dot { width: 6px; height: 6px; border-radius: 999px; background: #2FBF71; box-shadow: 0 0 0 3px rgb(47 191 113 / .16); }
.link { display: inline-flex; align-items: center; min-height: 38px; padding: 0 10px; border-radius: 10px; color: #565043; font-size: 12.5px; font-weight: 600; }
.link:hover { background: #ECE8DE; color: #1C1814; }
@media (max-width: 600px) { .page { padding: 12px 12px 32px; } .topbar { padding: 10px 12px; border-radius: 16px; } .logo { height: 26px; } }
</style>
