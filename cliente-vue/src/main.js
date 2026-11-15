import { createApp } from 'vue';
import App from './App.vue';
import { crearRouter } from './router/index.js';
import './styles/main.css';

createApp(App).use(crearRouter()).mount('#app');
