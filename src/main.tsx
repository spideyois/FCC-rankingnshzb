import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {CloudBar, pullCloud} from './storage/cloud';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<p style={{padding: 24}}>Loading FCC data…</p>);
pullCloud().finally(() => root.render(<><App /><CloudBar /></>));
