import React from 'react';
import { createRoot } from 'react-dom/client';
import { NavigationPreview } from '../../../src/features/attendance-navigation/NavigationPreview';
import './preview.css';
createRoot(document.getElementById('root')!).render(<NavigationPreview/>);
