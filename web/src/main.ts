import { createApp } from 'vue'

import App from '@/App.vue'
import { router } from '@/router'
import '@/styles/tokens.css'
import '@/styles/element-plus.css'
import '@/styles.css'

const app = createApp(App)
app.use(router)
app.mount('#app')
