import 'leaflet/dist/leaflet.css';
import './style.css';
import { MapApp } from './mapApp';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('Missing #app root element');
}

new MapApp(root);
