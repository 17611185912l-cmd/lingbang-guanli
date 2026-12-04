import { createApp, h } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { ElConfigProvider } from 'element-plus'
import 'element-plus/theme-chalk/base.css'
import 'element-plus/theme-chalk/el-message.css'
import App from './app.vue'
import '../../membership-rewards-admin/src/style.css'
import '../../membership-rewards-admin/src/spec/guide.css'
import './style.css'

createApp({ render: () => h(ElConfigProvider, { locale: zhCn }, () => h(App)) }).mount('#app')
