import { ref, watch } from 'vue'
import { isLang, useCmd, useLang } from '../../shared/i18n'
import type { Lang } from '../../shared/i18n'

const last = localStorage.getItem('lang') // ayar gelene kadar yanlış dil görünmesin
export const lang = ref<Lang>(isLang(last) ? last : navigator.language.startsWith('tr') ? 'tr' : 'en')
useLang(() => lang.value)
export const MAC = navigator.platform.startsWith('Mac')
if (MAC) useCmd('⌘')
watch(lang, l => { document.documentElement.lang = l; localStorage.setItem('lang', l) }, { immediate: true })
