import { createApp } from 'vue'
import App from './App.vue'
import Quick from './Quick.vue'
import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/comic-relief/latin-700.css'
import './style.css'

createApp(location.hash === '#quick' ? Quick : App).mount('#app')
