<template><AppShell><AdminRecord :path="`admin/jobs/${$route.params.id}/`" back="/admin/jobs" /><JobMessages class="mt-5" :job-id="Number($route.params.id)" role="admin" /></AppShell></template>
