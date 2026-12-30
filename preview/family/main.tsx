import React from 'react';
import { createRoot } from 'react-dom/client';
import FamilyPreview from '../../src/features/attendance-preview/family/FamilyPreview';

createRoot(document.getElementById('root')!).render(<React.StrictMode><FamilyPreview /></React.StrictMode>);
