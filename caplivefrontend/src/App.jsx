import { useEffect } from 'react'
import './App.css'
import { Routes, Route } from 'react-router-dom'
import StudentDashboard from './Screens/StudentDashBoard'
import SuccessScreen from './Screens/SuccessScreen'
import InstallmentSuccessScreen from './Screens/InstallmentSuccessScreen'
import CancelScreen from './Screens/CancelScreen'
import AdminFlags from './Screens/AdminFlags'
import SmsSignupScreen from './Screens/SmsSignupScreen'
import MaintenanceScreen from './Screens/MaintenanceScreen'
import { initPixel } from './utils/metaPixel'
import { trackAnonymousPageView } from './lib/tracking'

import ConsentBanner from './Components/ConsentBanner';
import SchoolStep from './Components/SchoolStep';
import NotFound from './Screens/NotFound';

function App() {
  useEffect(() => {
    // Without analytics consent the visit is still counted, anonymously and without cookies.
    const onConsent = () => { initPixel(); trackAnonymousPageView(); };
    onConsent();
    window.addEventListener('studentlife:consent_changed', onConsent);
    return () => window.removeEventListener('studentlife:consent_changed', onConsent);
  }, []);

  if (import.meta.env.VITE_MAINTENANCE_MODE === 'true') {
    return <MaintenanceScreen />;
  }

  return (
    <>
    <ConsentBanner />
    <Routes>
      <Route path="/" element={<SchoolStep><StudentDashboard /></SchoolStep>} />
      <Route path="/success" element={<SuccessScreen />} />
      <Route path="/installment-success" element={<InstallmentSuccessScreen />} />
      <Route path="/cancel" element={<CancelScreen />} />
      <Route path="/sms-signup/:slug" element={<SmsSignupScreen />} />
      <Route path="/admin/flags" element={<AdminFlags />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  )
}

export default App



