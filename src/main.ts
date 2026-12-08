import '@fontsource/caveat/latin-600.css';
import './ui/styles.css';
import { mountApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (root) mountApp(root);
