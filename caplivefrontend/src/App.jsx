import { useEffect, useRef } from 'react'
import './App.css'
import { Routes, Route, useLocation } from 'react-router-dom'
import StudentDashboard from './Screens/StudentDashBoard'
import SuccessScreen from './Screens/SuccessScreen'
import InstallmentSuccessScreen from './Screens/InstallmentSuccessScreen'
import CancelScreen from './Screens/CancelScreen'
import AdminFlags from './Screens/AdminFlags'
import SmsSignupScreen from './Screens/SmsSignupScreen'
import MaintenanceScreen from './Screens/MaintenanceScreen'
import { initPixel } from './utils/metaPixel'

import {
  createDesignId,
  getOrCreateDesignId,
  identifyVisitor,
  normalizeCapPackage,
  normalizeEducationType,
  normalizeDesignMarket,
  pushEvent,
} from './lib/tracking';
import { startRecording } from './lib/sessionRecorder';

const STARTED_DESIGN_STORAGE_KEY = 'studentlife_gradcap_started_design_id';
const SELECTED_PACKAGE_STORAGE_KEY = 'studentlife_gradcap_selected_package';

function App() {
  const location = useLocation();
  const previousPathRef = useRef(location.pathname);

  useEffect(() => {
    initPixel();
  }, []);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    previousPathRef.current = location.pathname;
    if (import.meta.env.VITE_MAINTENANCE_MODE === 'true' || location.pathname !== '/') return;

    if (previousPath === '/success' || previousPath === '/installment-success') {
      createDesignId();
    }
    
    const searchParams = new URLSearchParams(window.location.search);
    const program = searchParams.get("program") || undefined;
    const school = searchParams.get("school") || undefined;
    const pkg = searchParams.get("package") || searchParams.get("pakke") || undefined;
    const market = normalizeDesignMarket(searchParams.get("market") || undefined);
    const designId = getOrCreateDesignId();
    const normalizedPackage = pkg ? normalizeCapPackage(pkg) : undefined;
    const hasStartedDesign = sessionStorage.getItem(STARTED_DESIGN_STORAGE_KEY) === designId;

    identifyVisitor('graduation_cap', 'gradcap_configurator', {
      educationType: program,
      school,
      package: pkg,
    });

    if (!hasStartedDesign) {
      const startParams = { design_id: designId };
      if (program) startParams.education_type = normalizeEducationType(program);
      if (normalizedPackage) startParams.cap_package = normalizedPackage;
      if (market) startParams.market = market;

      pushEvent('configurator_started', startParams, 'gradcap_configurator');
      sessionStorage.setItem(STARTED_DESIGN_STORAGE_KEY, designId);
      sessionStorage.setItem(SELECTED_PACKAGE_STORAGE_KEY, normalizedPackage || '');
    } else if (normalizedPackage && normalizedPackage !== sessionStorage.getItem(SELECTED_PACKAGE_STORAGE_KEY)) {
      pushEvent('cap_package_selected', {
        design_id: designId,
        cap_package: normalizedPackage,
        ...(program ? { education_type: normalizeEducationType(program) } : {}),
      }, 'gradcap_configurator');
      sessionStorage.setItem(SELECTED_PACKAGE_STORAGE_KEY, normalizedPackage);
    }
    // startRecording();
  }, [location.pathname, location.search]);

  if (import.meta.env.VITE_MAINTENANCE_MODE === 'true') {
    return <MaintenanceScreen />;
  }

  return (
    <Routes>
      <Route path="/" element={<StudentDashboard />} />
      <Route path="/success" element={<SuccessScreen />} />
      <Route path="/installment-success" element={<InstallmentSuccessScreen />} />
      <Route path="/cancel" element={<CancelScreen />} />
      <Route path="/sms-signup/:slug" element={<SmsSignupScreen />} />
      <Route path="/admin/flags" element={<AdminFlags />} />
    </Routes>
  )
}

export default App



