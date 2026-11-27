import 'leaflet/dist/leaflet.css';
import './style.css';
import { NvisMapApp } from './mapApp';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('Missing #app root element');
}

new NvisMapApp(root);
