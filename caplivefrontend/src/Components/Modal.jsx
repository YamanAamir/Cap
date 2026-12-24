import React, { useState, useEffect } from 'react';
import { X, Printer, Download, Mail, CheckCircle, Package, Star, User, CreditCard, ArrowLeft, ArrowRight, Loader2, ShoppingCart, Settings, Tag } from 'lucide-react';
import { loadStripe } from "@stripe/stripe-js/pure";
import { useRef } from 'react';
import { pushEvent, identifyVisitor, getOrCreateVisitorId, setAdUserData } from '../lib/tracking';
import { getDesignContext } from '../lib/designContext';
import { getConsent } from '../lib/consent';
import { captureCapViews } from '../utils/capCapture';
import { validateDiscountCode, getDiscountSettings } from '../services/marketing.api';

////////Production Student Life////////
const getStripe = () => loadStripe("pk_live_51S0HgIFDBW3pcErGOmI6vsVCXStMih46KJXjrOiFHppAj6h0tHOp4zDYMoLyTQn7Uk99pePatnCFrqLh6AAblGa300Wm8qbiRe");

////////DEV Student Life////////
// const getStripe = () => loadStripe("pk_test_51S0HgS2ZnQzLDaK40M9tlj1n72wtQNsUNhG986xbE6bfHxWmFfOMJfWGAbg4QrAlFtnhVCtOajoIqUbRgSBnRnkb00iMo1bD1o");

import { getBaseUrl } from '../services/marketing.api';
import { SCHOOL_NAMES, getRememberedSchool } from '../lib/schools.js';

const QuoteModal = ({ isOpen, onClose, selectedOptions, price, onContinueConfiguring, packageName, program, installmentPlan }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const checkoutOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !checkoutOpenRef.current) {
      pushEvent('view_cart', { value: price, currency: 'DKK' });
      pushEvent('begin_checkout', { value: price, currency: 'DKK' });
    }
    checkoutOpenRef.current = isOpen;
  }, [isOpen, price]);
  const [isLoading, setIsLoading] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [expressConfig, setExpressConfig] = useState({ active: true, price: 250 });
  const [discountCodeInput, setDiscountCodeInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(null);
  const [discountError, setDiscountError] = useState('');
  const [discountLoading, setDiscountLoading] = useState(false);
  const [discountSettings, setDiscountSettings] = useState({
    isEnabled: true,
    disabledMessage: 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.',
  });
  const [priceConfig, setPriceConfig] = useState(null);
  const [deliverySettings, setDeliverySettings] = useState({ "Denmark": 79, "Grønland": 348 });
  const [paymentMethod, setPaymentMethod] = useState(installmentPlan ? 'installment' : 'full'); // 'full' | 'installment'
  const [emailError, setEmailError] = useState('');
  const [parcelShops, setParcelShops] = useState([]);
  const [loadingParcelShops, setLoadingParcelShops] = useState(false);
  const [parcelShopError, setParcelShopError] = useState('');

  const handleSearchParcelShops = async () => {
    const zip = String(customerDetails.postalCode || '').trim();
    if (zip.length < 4) {
      setParcelShopError('Indtast venligst et gyldigt postnummer først.');
      return;
    }
    setLoadingParcelShops(true);
    setParcelShopError('');
    try {
      const street = encodeURIComponent(customerDetails.address || '');
      const res = await fetch(`${getBaseUrl()}/orders/gls/parcelshops?zipcode=${encodeURIComponent(zip)}&street=${street}&countryCode=DK`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Kunne ikke hente pakkeshops');
      setParcelShops(Array.isArray(data.shops) ? data.shops : []);
      if (!data.shops || data.shops.length === 0) {
        setParcelShopError('Ingen GLS Pakkeshops fundet i nærheden.');
      }
    } catch (err) {
      setParcelShopError(err.message || 'Fejl ved hentning af GLS Pakkeshops');
    } finally {
      setLoadingParcelShops(false);
    }
  };

  useEffect(() => {
    setPaymentMethod(installmentPlan ? 'installment' : 'full');
  }, [installmentPlan]);

  // Fill in the school chosen on studentlife.dk when checkout opens, unless the student typed one.
  useEffect(() => {
    const school = isOpen ? getRememberedSchool() : '';
    if (school) setCustomerDetails(details => (details.Skolenavn ? details : { ...details, Skolenavn: school }));
  }, [isOpen]);

  const [customerDetails, setCustomerDetails] = useState({
    firstName: '',
    lastName: '',
    email: '',
    countryCode: '',
    phone: '',
    Skolenavn: getRememberedSchool(),
    address: '',
    city: '',
    postalCode: '',
    notes: '',
    deliveryType: "regular"
  });

  // Fetch Express Surcharge from Admin-editable Flags
  useEffect(() => {
    const fetchDynamicPrices = async () => {
      try {
        const res = await fetch(`${getBaseUrl()}/marketing/configurator-settings`);
        if (res.ok) {
          const data = await res.json();
          if (data.priceConfig) setPriceConfig(data.priceConfig);

          const progKey = Object.keys(data.deliveryCharges || {}).find(k => k.toLowerCase() === (program || '').toLowerCase()) || program;

          if (data.deliveryCharges && data.deliveryCharges[progKey]) {
            setDeliverySettings(data.deliveryCharges[progKey]);
          } else if (data.deliveryCharges && data.deliveryCharges['STX']) {
            setDeliverySettings(data.deliveryCharges['STX']);
          }

          if (data.expressDelivery && data.expressDelivery[progKey]) {
            setExpressConfig(data.expressDelivery[progKey]);
          } else if (data.expressDelivery && data.expressDelivery['STX']) {
            setExpressConfig(data.expressDelivery['STX']);
          }
        }
      } catch (err) {
        console.error('Failed to fetch dynamic prices:', err);
      }
    };
    if (isOpen) {
      fetchDynamicPrices();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      getDiscountSettings()
        .then((settings) => {
          if (settings && typeof settings.isEnabled === 'boolean') {
            setDiscountSettings(settings);
          }
        })
        .catch((err) => console.error('Failed to fetch discount settings:', err));
    }
  }, [isOpen]);

  // --- outside renderCustomerDetails, in your component ---
  const refs = {
    firstName: useRef(null),
    lastName: useRef(null),
    email: useRef(null),
    phone: useRef(null),
    Skolenavn: useRef(null),
    address: useRef(null),
    city: useRef(null),
    country: useRef(null),
    postalCode: useRef(null),
    notes: useRef(null),
  };

  // Ordered list of refs (for enter + click navigation)
  const refOrder = [
    refs.firstName,
    refs.lastName,
    refs.email,
    refs.phone,
    refs.Skolenavn,
    refs.address,
    refs.city,
    refs.postalCode,
    refs.country,
    refs.notes,
  ];

  const lastFocusedIndex = useRef(-1);

  // Track which field was last focused - ONLY on step 1
  useEffect(() => {
    if (currentStep !== 1) return;
    console.log('first');

    const handleFocus = (index) => {
      lastFocusedIndex.current = index;
      console.log('second');
    };

    // Add focus event listeners to all refs
    refOrder.forEach((ref, index) => {
      if (ref.current) {
        ref.current.addEventListener("focus", () => handleFocus(index));
        console.log('third');
      }
    });

    return () => {
      // Cleanup focus event listeners
      refOrder.forEach((ref) => {
        if (ref.current) {
          ref.current.removeEventListener("focus", () => { });
          console.log('fourth');
        }
      });
    };
  }, [currentStep]); // Re-run when step changes

  // Click outside → focus next field - ONLY on step 1
  useEffect(() => {
    if (currentStep !== 1) return;

    const handleClick = (e) => {
      // Don't trigger if clicking on form elements or buttons
      if (e.target.matches('input, textarea, select')) {
        return;
      }
      // If we have a last focused field and it's not the last one
      if (lastFocusedIndex.current >= 0 && lastFocusedIndex.current < refOrder.length - 1) {
        const nextIndex = lastFocusedIndex.current + 1;
        refOrder[nextIndex].current?.focus();
      } else if (lastFocusedIndex.current === -1) {
        // No field focused yet, focus first field
        refOrder[0].current?.focus();
      }
      // If lastFocusedIndex.current is the last field, do nothing
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [currentStep]); // Re-run when step changes

  const [orderDate] = useState(`CAP-${Date.now()}`);

  if (!isOpen) return null;

  const steps = orderComplete ? ['Thank You'] : ['Ordre oversigt', 'Leveringsoplysninger', 'Ordrebekræftelse'];

  // Price definitions for each option
  const currentPriceConfig = priceConfig?.[packageName || 'standard'] || {};

  // Function to calculate total price


  const formatValue = (value, section, key) => {
    let displayValue = '';
    let price = 0;
    let standardPrice = 0;

    const standardConfig = priceConfig?.['standard'] || {};

    if (typeof value === 'object' && value.name) {
      displayValue = value.name;
      if (currentPriceConfig[section] && currentPriceConfig[section][key] && currentPriceConfig[section][key][value.name] !== undefined) {
        price = currentPriceConfig[section][key][value.name];
      } else if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value.name] !== undefined) {
        price = standardConfig[section][key][value.name];
      }
      if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value.name] !== undefined) {
        standardPrice = standardConfig[section][key][value.name];
      }
    } else if (typeof value === 'string') {
      if (value.startsWith('data:image')) {
        displayValue = 'Billede uploadet';
      } else {
        displayValue = value;
        if (currentPriceConfig[section] && currentPriceConfig[section][key] && currentPriceConfig[section][key][value] !== undefined) {
          price = currentPriceConfig[section][key][value];
        } else if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value] !== undefined) {
          price = standardConfig[section][key][value];
        }
        if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value] !== undefined) {
          standardPrice = standardConfig[section][key][value];
        }
      }
    } else if (typeof value === 'number') {
      displayValue = value.toString();
      if (currentPriceConfig[section] && currentPriceConfig[section][key] && currentPriceConfig[section][key][value.toString()] !== undefined) {
        price = currentPriceConfig[section][key][value.toString()];
      } else if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value.toString()] !== undefined) {
        price = standardConfig[section][key][value.toString()];
      }
      if (standardConfig[section] && standardConfig[section][key] && standardConfig[section][key][value.toString()] !== undefined) {
        standardPrice = standardConfig[section][key][value.toString()];
      }
    }

    if (
      (program?.toLowerCase() === "landmand" || program?.toLowerCase() === "stu") &&
      section === "FOER" &&
      key === "Foer" &&
      displayValue === "Viskose"
    ) {
      price = 0;
      standardPrice = 0;
    }

    if (displayValue === '' || displayValue === 'Ikke valgt') {
      return 'Ikke valgt';
    }

    if (packageName === 'premium' && (price > 0 || standardPrice > 0)) {
      return `${displayValue} (Inklusive)`;
    } else if (price > 0 && packageName !== 'premium') {
      return `${displayValue} (+${price} DKK)`;
    }

    return displayValue;
  };

  // Filter out empty or default values for cleaner display
  //   const filterOptions = (options) => {
  //   // Define relationships between text fields and their color fields
  //   const relatedPairs = {
  //     "Broderi foran": "Broderi farve",
  //     "Navne broderi": "Broderifarve",
  //     "Skolebroderi": "Skolebroderi farve",
  //   };

  //   // First, make a shallow copy so we can safely delete keys
  //   const filtered = { ...options };

  //   // Loop through each related pair
  //   for (const [textKey, colorKey] of Object.entries(relatedPairs)) {
  //     if (filtered[textKey] === "") {
  //       // If the main text field is empty, remove its color field
  //       delete filtered[colorKey];
  //     }
  //   }

  //   // Now remove unwanted keys and empty/null values
  //   return Object.fromEntries(
  //     Object.entries(filtered).filter(([key, value]) => {
  //       if (key === "Ingen") return false;
  //       if (value === null || value === undefined) return false;
  //       if (typeof value === "object" && (!value.name || value.name === "")) return false;
  //       // Keep empty strings for display logic if needed
  //       return true;
  //     })
  //   );
  // };

  const filterOptions = (options) => {
    // Define pairs of text fields and their related color fields
    const relatedPairs = {
      "Broderi foran": "Broderi farve",
      "Navne broderi": "Broderifarve",
      "Skolebroderi": "Skolebroderi farve",
    };

    // Make a shallow copy so we can safely modify it
    const filtered = { ...options };

    if (filtered.Kokarde === "Flag") {
      delete filtered.Type;
      delete filtered.selectedType;
    } else if (filtered.Kokarde) {
      delete filtered.Flag;
      delete filtered.selectedFlag;
    }

    // Remove empty text fields and their related color fields
    for (const [textKey, colorKey] of Object.entries(relatedPairs)) {
      if (filtered[textKey] === "") {
        delete filtered[textKey];
        delete filtered[colorKey];
      }
    }

    if (


      selectedOptions.SKYGGE.Type == "Glimmer"
    ) {
      delete selectedOptions.SKYGGE.Materiale;
    }
    if (


      selectedOptions.TILBEHØR['Ekstra korkarde'] == "Fravalgt" || selectedOptions.TILBEHØR['Ekstra korkarde'] == "No"
    ) {
      delete selectedOptions.TILBEHØR['Ekstra korkarde Text'];
    }

    // Now filter out unwanted keys and handle value translations
    return Object.fromEntries(
      Object.entries(filtered).filter(([key, value]) => {

        if (key === "Ingen" || key === "selectedFlags" || key === "Indvendigt foer billede layout") return false;
        if (value === null || value === undefined) return false;
        if (Array.isArray(value)) return value.length > 0;
        if (typeof value === "object" && (!value.name || value.name === "")) return false;
        if (value === "") return false; // Remove any other empty strings
        return true;
      }).map(([key, value]) => {
        // 🟢 Convert specific values
        if (typeof value === "string" && !value.startsWith("data:image")) {
          if (value.trim().toLowerCase() === "none") value = "INGEN";
          else if (value.trim().toLowerCase() === "yes") value = "Ja";
          else if (value.trim().toLowerCase() === "no") value = "Fravalgt";
        }
        return [key, value];
      })
    );
  };




  // --- price calculation logic ---
  // --- price calculation logic ---
  // For Grønland, we replace the 79 DKK default fee with the 348 DKK shipping fee.
  const country = customerDetails.country || "Denmark";
  // zee express price logic
  const deliverySurcharge = customerDetails.deliveryType === 'express' ? expressConfig.price : 0;
  // The price from StudentDashBoard already includes Denmark standard shipping fee. We subtract it back out to recalculate for the selected country.
  const baselineDeliveryFee = deliverySettings['Denmark'] || 79;
  const basePrice = parseFloat(price) - baselineDeliveryFee + (deliverySettings[country] || 79) + deliverySurcharge;
  const discountAmount = appliedDiscount?.discountAmount || 0;
  const finalPrice = Math.max(0, basePrice - discountAmount).toFixed(2);

  const handleClearDiscount = () => {
    setDiscountCodeInput('');
    setDiscountError('');
    setAppliedDiscount(null);
  };

  const handleApplyDiscount = async () => {
    if (!discountCodeInput.trim()) return;
    if (discountSettings.isEnabled === false) {
      setAppliedDiscount(null);
      setDiscountError(discountSettings.disabledMessage || 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.');
      return;
    }
    setDiscountLoading(true);
    setDiscountError('');
    try {
      const codeDigits = (customerDetails.countryCode || '').replace(/\D/g, '');
      const phoneDigits = (customerDetails.phone || '').replace(/\D/g, '');
      if (!codeDigits) {
        setDiscountError('Indtast venligst landekode først.');
        setDiscountLoading(false);
        return;
      }
      if (phoneDigits.length !== 8) {
        setDiscountError('Telefonnummer skal være præcis 8 cifre for at bruge rabatkode.');
        setDiscountLoading(false);
        return;
      }
      const fullPhone = `+${codeDigits}${phoneDigits}`;
      const result = await validateDiscountCode({
        code: discountCodeInput.trim(),
        phone: fullPhone,
        totalPrice: basePrice,
      });
      setAppliedDiscount(result);
    } catch (err) {
      setAppliedDiscount(null);
      setDiscountError(err.message);
    } finally {
      setDiscountLoading(false);
    }
  };

  const isValidEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  };

  const handleInputChange = (field, value) => {
    setCustomerDetails(prev => ({
      ...prev,
      [field]: value
    }));
    if (field === 'email') {
      if (value.trim() && !isValidEmail(value)) {
        setEmailError('Indtast venligst en gyldig e-mailadresse');
      } else {
        setEmailError('');
      }
    }
  };

  // Validate customer details
  const validateCustomerDetails = () => {
    const required = ['firstName', 'lastName', 'email', 'countryCode', 'phone', 'address', 'city', 'postalCode'];
    const allFilled = required.every(field => (customerDetails[field] || '').trim() !== '');
    if (!allFilled) {
      alert('Udfyld venligst alle påkrævede felter (inklusive landekode og telefonnummer).');
      return false;
    }
    if (!isValidEmail(customerDetails.email)) {
      setEmailError('Indtast venligst en gyldig e-mailadresse');
      refs.email.current?.focus();
      return false;
    }
    const cleanCountryCode = (customerDetails.countryCode || '').replace(/\D/g, '');
    if (!cleanCountryCode) {
      alert('Indtast venligst landekode (f.eks. 45).');
      return false;
    }
    const cleanPhone = (customerDetails.phone || '').replace(/\D/g, '');
    if (cleanPhone.length !== 8) {
      alert('Telefonnummer skal være præcis 8 cifre.');
      refs.phone.current?.focus();
      return false;
    }
    setEmailError('');
    return true;
  };

  const buildFilteredOptions = (selectedOptions) => {
    return Object.fromEntries(
      Object.entries(selectedOptions).map(([category, options]) => {
        return [category, filterOptions(options)];
      }).filter(([, filtered]) => Object.keys(filtered).length > 0) // remove empty categories
    );
  };

  // Handle order submission
  const handleConfirmOrder = async () => {
    if (!discountSettings.isEnabled && discountCodeInput.trim()) {
      alert(discountSettings.disabledMessage || 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.');
      return;
    }
    setIsLoading(true);

    ["preview-iframe", "preview-iframe2"].forEach((id) => {
      const iframe = document.getElementById(id);
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage("Tilvælg:no", "*");
      }
    });

    const orderDate = new Date().toISOString();
    let capImages = {};
    try {
      capImages = await captureCapViews();
    } catch (err) {
      console.warn('Cap image capture failed:', err);
    }

    const isInstallment = paymentMethod === 'installment' && !!installmentPlan;
    const cleanCountryCode = (customerDetails.countryCode || '').replace(/\D/g, '');
    const cleanPhone = (customerDetails.phone || '').replace(/\D/g, '');
    if (!cleanCountryCode || cleanPhone.length !== 8) {
      alert('Udfyld venligst landekode og et 8-cifret telefonnummer.');
      setIsLoading(false);
      return;
    }
    const fullFormattedPhone = `+${cleanCountryCode}${cleanPhone}`;

    const gaValue = (field) => new Promise(resolve => {
      const timer = setTimeout(() => resolve(undefined), 500);
      if (getConsent().analytics_storage !== 'granted' || !window.gtag) { clearTimeout(timer); resolve(undefined); return; }
      window.gtag('get', import.meta.env.VITE_GA4_MEASUREMENT_ID || 'G-0B3RT38RHL', field, value => { clearTimeout(timer); resolve(value); });
    });
    const [clientId, sessionIdForAnalytics] = await Promise.all([gaValue('client_id'), gaValue('session_id')]);
    const orderData = {
      analytics: { ...getDesignContext(), client_id: clientId, session_id: sessionIdForAnalytics, consent: getConsent() },
      customerDetails: {
        ...customerDetails,
        countryCode: cleanCountryCode,
        phone: cleanPhone,
        fullPhone: fullFormattedPhone,
      },
      selectedOptions: buildFilteredOptions(selectedOptions),
      totalPrice: finalPrice,
      currency: "DKK",
      orderDate,
      orderNumber: `CAP-${Date.now()}`,
      email: customerDetails.email,
      packageName: packageName,
      program: program,
      capImages: Object.keys(capImages).length > 0 ? capImages : null,
      visitorId: getOrCreateVisitorId(),
      discountCode: appliedDiscount?.discount?.code || null,
      isInstallment: isInstallment,
      installmentPlanId: isInstallment ? installmentPlan.id : null,
      installmentDetails: null, // Handled dynamically by backend now
      liningPhoto:
        (typeof selectedOptions.FOER?.['Indvendigt foer billede'] === 'string' &&
          selectedOptions.FOER['Indvendigt foer billede'].startsWith('data:image')
          ? selectedOptions.FOER['Indvendigt foer billede']
          : null),
    };

    try {
      const rawUrl = import.meta.env.VITE_API_BASE_URL || getBaseUrl();
      const apiRoot = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/$/, '')}/api`;

      // Standard Stripe Checkout Flow (Handles both full and installments now)
      const stripeRes = await fetch(`${apiRoot}/sendEmail/create-checkout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...orderData,
          frontendUrl: window.location.origin + "/studentlife"
        }),
      });

      const stripeContentType = stripeRes.headers.get("content-type");
      let stripeData = {};
      if (stripeContentType && stripeContentType.includes("application/json")) {
        stripeData = await stripeRes.json();
      } else {
        const text = await stripeRes.text();
        console.error("Non-JSON Stripe response:", stripeRes.status, text);
        throw new Error(`Kunne ikke starte betaling (${stripeRes.status}).`);
      }

      if (!stripeRes.ok) {
        throw new Error(stripeData.message || "Failed to create Stripe checkout session");
      }

      const { id: sessionId, url: checkoutUrl } = stripeData;

      const customerName = `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim();

      pushEvent('payment_redirect', { value: finalPrice, currency: 'DKK', payment_plan: isInstallment ? 'installment' : 'full' });


      setAdUserData({ email: customerDetails.email, phone: fullFormattedPhone || cleanPhone });
      identifyVisitor('graduation_cap', 'gradcap_configurator', {
        name: customerName,
        firstName: customerDetails.firstName,
        lastName: customerDetails.lastName,
        email: customerDetails.email,
        phone: cleanPhone,
        fullPhone: fullFormattedPhone,
        school: customerDetails.Skolenavn,
        schoolName: customerDetails.Skolenavn,
        educationType: program,
        package: packageName,
        address: customerDetails.address,
        city: customerDetails.city,
        postalCode: customerDetails.postalCode,
        country: customerDetails.country,
        notes: customerDetails.notes,
      });

      // 1️⃣ Direct redirect if hosted checkout URL is provided (Frisbii / Flatpay or Stripe Checkout URL)
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }

      // 2️⃣ Stripe client-side redirect fallback
      if (sessionId) {
        const stripe = await getStripe();
        if (stripe) {
          await stripe.redirectToCheckout({ sessionId });
          return;
        }
      }

      throw new Error("Ingen betalingslink modtaget.");

    } catch (error) {
      pushEvent('checkout_error', { reason: 'checkout_creation_failed' });
      console.error("Error during checkout:", error);
      alert(error.message || "Der opstod en fejl under ordren. Prøv venligst igen.");
      setIsLoading(false);
    }
  };

  // Reset modal to initial state
  const handleResetModal = () => {
    setCurrentStep(0);
    setIsLoading(false);
    setOrderComplete(false);
    setCustomerDetails({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      countryCode: '',
      Skolenavn: getRememberedSchool(),
      address: '',
      city: '',
      postalCode: '',
      country: 'Denmark',
      notes: '',
      shippingPrice: 79
    });
  };

  // Step 1: Quote Review (Original content)
  const renderQuoteReview = () => (
    <div className="overflow-y-auto px-6 py-4">
      <div className="space-y-6">
        {console.log(selectedOptions)
        }
        {Object.entries(selectedOptions).map(([category, options]) => {
          const filteredOptions = filterOptions(options);

          if (Object.keys(filteredOptions).length === 0) return null;

          return (
            <div
              key={category}
              className="group bg-[#f9fbfb] rounded-[20px] p-4 transition-all duration-300 border border-[#e5ecec]"
            >
              <div className="flex items-center mb-3.5">
                <div className="p-2 bg-[#e6f3f3] rounded-[12px] mr-3">
                  <Star className="w-4 h-4 text-[#16777b]" />
                </div>
                <h3 className="text-base font-bold text-[#0a172c] tracking-wide uppercase">
                  {category}
                </h3>
                <div className="flex-1 h-px bg-[#dce8e8] ml-3"></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {Object.entries(filteredOptions).map(([key, value]) => (
                  <div
                    key={key}
                    className="flex justify-between items-center px-4 py-3 bg-white rounded-[14px] border border-[#e2e8ec] hover:border-[#99cdcf] transition-all duration-200"
                  >
                    <span className="text-sm text-[#5b6575] font-medium">
                      {key}
                    </span>
                    <span className="text-sm text-gray-900 font-semibold text-right ml-3 bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent">
                      {/*zee*/}
                      {typeof value === "string" && value.startsWith("data:image") ? (
                        <div className="flex flex-col items-end">
                          <img
                            src={value}
                            alt="Uploadet billede"
                            className="w-12 h-12 object-cover rounded-lg border border-green-200"
                          />
                          <span className="text-[10px] text-green-600 mt-1">Billede uploadet</span>
                        </div>
                      ) : (
                        formatValue(value, category, key)
                      )}
                      {/*zee*/}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // Step 2: Customer Details Form
  // Step 2: Customer Details Form
  const renderCustomerDetails = () => {
    // Handle Enter key press - follow the refOrder sequence
    const handleKeyPress = (e, currentFieldName) => {
      if (e.key === 'Enter') {
        e.preventDefault();

        // Find current field index
        const currentIndex = refOrder.findIndex(ref => ref.current?.name === currentFieldName);

        // Move to next field if not last
        if (currentIndex >= 0 && currentIndex < refOrder.length - 1) {
          refOrder[currentIndex + 1].current?.focus();
        } else if (currentIndex === refOrder.length - 1) {
          // If on last field (notes), proceed to next step if validation passes
          if (validateCustomerDetails()) {
            setCurrentStep(prev => prev + 1);
          }
        }
      }
    };

    return (
      <div className="overflow-y-auto px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
            {/* First Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Fornavn *
              </label>
              <input
                ref={refs.firstName}
                name="firstName"
                type="text"
                value={customerDetails.firstName || ""}
                onChange={(e) => handleInputChange("firstName", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "firstName")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Indtast dit fornavn"
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Efternavn *
              </label>
              <input
                ref={refs.lastName}
                name="lastName"
                type="text"
                value={customerDetails.lastName || ""}
                onChange={(e) => handleInputChange("lastName", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "lastName")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Indtast dit efternavn"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Email *
              </label>
              <input
                ref={refs.email}
                name="email"
                type="email"
                value={customerDetails.email || ""}
                onChange={(e) => handleInputChange("email", e.target.value)}
                onBlur={() => {
                  if (customerDetails.email?.trim() && !isValidEmail(customerDetails.email)) {
                    setEmailError('Indtast venligst en gyldig e-mailadresse');
                  }
                }}
                onKeyPress={(e) => handleKeyPress(e, "email")}
                className={`w-full px-3 py-2 border ${emailError ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-green-500 focus:border-green-500'} rounded-lg focus:ring-2 transition-all duration-200`}
                placeholder="Indtast din mail"
              />
              {emailError && (
                <p className="text-red-500 text-xs mt-1 font-medium">{emailError}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Telefonnr. *
              </label>
              <div className="flex gap-2">
                <div className="relative w-20 shrink-0">
                  <span className="absolute left-2.5 top-2.5 font-bold text-gray-400">+</span>
                  <input
                    type="tel"
                    maxLength={4}
                    value={customerDetails.countryCode || ""}
                    onChange={(e) => handleInputChange("countryCode", e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                    className="w-full pl-6 pr-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200 font-medium"
                    placeholder="45"
                    required
                  />
                </div>
                <div className="relative flex-1">
                  <input
                    ref={refs.phone}
                    name="phone"
                    type="tel"
                    maxLength={8}
                    value={customerDetails.phone || ""}
                    onChange={(e) => handleInputChange("phone", e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                    onKeyPress={(e) => handleKeyPress(e, "phone")}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                    placeholder="8 cifre (f.eks. 12345678)"
                    required
                  />
                </div>
              </div>
            </div>

            {/* School Name + Deliver to School */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Skole navn *
              </label>
              <input
                ref={refs.Skolenavn}
                name="Skolenavn"
                type="text"
                value={customerDetails.Skolenavn || ""}
                onChange={(e) => handleInputChange("Skolenavn", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "Skolenavn")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Søg eller skriv dit skolenavn"
                list="studentlife-school-list"
                autoComplete="off"
              />
              {/* Client's school list; students can still type a school that is not on it. */}
              <datalist id="studentlife-school-list">
                {SCHOOL_NAMES.map(name => <option key={name} value={name} />)}
              </datalist>

              <div className="mt-2 flex items-center">
                <input
                  type="checkbox"
                  checked={customerDetails.deliverToSchool || false}
                  onChange={(e) =>
                    handleInputChange("deliverToSchool", e.target.checked)
                  }
                  className="h-4 w-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                  id="deliverToSchool"
                />
                <label
                  htmlFor="deliverToSchool"
                  className="ml-2 text-sm text-gray-700"
                >
                  Levering til skolen
                </label>
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Adresse *
              </label>
              <input
                ref={refs.address}
                name="address"
                type="text"
                value={customerDetails.address || ""}
                onChange={(e) => handleInputChange("address", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "address")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Indtast dit vejnavn"
              />
            </div>

            {/* City */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                By *
              </label>
              <input
                ref={refs.city}
                name="city"
                type="text"
                value={customerDetails.city || ""}
                onChange={(e) => handleInputChange("city", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "city")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Indtast din by"
              />
            </div>

            {/* Postal Code */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Postnr. *
              </label>
              <input
                ref={refs.postalCode}
                name="postalCode"
                type="text"
                value={customerDetails.postalCode || ""}
                onChange={(e) => handleInputChange("postalCode", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "postalCode")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                placeholder="Indtast dit post nr"
              />
            </div>

            {/* Country */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Land
              </label>
              <select
                ref={refs.country}
                name="country"
                value={customerDetails.country || "Denmark"}
                onChange={(e) => handleInputChange("country", e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, "country")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
              >
                <option value="Denmark">Denmark</option>
                <option value="Grønland">Grønland</option>
                <option value="Sweden">Sweden</option>
                <option value="Norway">Norway</option>
                <option value="Germany">Germany</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* GLS Pakkeshop (valgfrit, kun Danmark & ikke skolelevering) */}
          {!customerDetails.deliverToSchool && (!customerDetails.country || customerDetails.country === "Denmark") && (
            <div className="mt-4 p-3.5 rounded-lg border border-slate-200 bg-slate-50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-sm font-semibold text-gray-800">
                    GLS Pakkeshop (valgfrit)
                  </label>
                  <p className="text-xs text-gray-500">
                    Vælg en GLS Pakkeshop nær dit postnummer, eller lad den være tom for standardlevering.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSearchParcelShops}
                  disabled={loadingParcelShops}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#073f41] text-white hover:bg-[#052e30] transition-colors disabled:opacity-50"
                >
                  {loadingParcelShops ? 'Søger...' : 'Find nærmeste Pakkeshop'}
                </button>
              </div>
              {parcelShopError && (
                <p className="mt-2 text-xs text-red-600">{parcelShopError}</p>
              )}
              {parcelShops.length > 0 && (
                <div className="mt-3 space-y-1.5 max-h-44 overflow-y-auto">
                  <label className="flex items-center gap-2 p-2 rounded border border-slate-200 bg-white cursor-pointer text-xs">
                    <input
                      type="radio"
                      name="glsParcelShop"
                      checked={!customerDetails.parcelShopId}
                      onChange={() => {
                        handleInputChange("parcelShopId", "");
                        handleInputChange("parcelShopName", "");
                      }}
                    />
                    <span className="font-medium text-gray-700">Ingen Pakkeshop valgt (levering til adresse)</span>
                  </label>
                  {parcelShops.map((shop) => (
                    <label key={shop.id} className="flex items-start gap-2 p-2 rounded border border-slate-200 bg-white cursor-pointer text-xs hover:border-[#073f41]">
                      <input
                        type="radio"
                        name="glsParcelShop"
                        className="mt-0.5"
                        checked={customerDetails.parcelShopId === shop.id}
                        onChange={() => {
                          handleInputChange("parcelShopId", shop.id);
                          handleInputChange("parcelShopName", `${shop.companyName}, ${shop.streetName}, ${shop.zipCode} ${shop.cityName}`);
                        }}
                      />
                      <div>
                        <span className="font-semibold text-gray-800">{shop.companyName}</span>
                        <span className="block text-gray-500">{shop.streetName}, {shop.zipCode} {shop.cityName}</span>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="mt-4">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Bemærkninger til ordren (valgfrit)
            </label>
            <textarea
              ref={refs.notes}
              name="notes"
              value={customerDetails.notes || ""}
              onChange={(e) => handleInputChange("notes", e.target.value)}
              onKeyPress={(e) => handleKeyPress(e, "notes")}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
              placeholder="Har du særlige ønsker eller kommentarer til din ordre..."
            />
          </div>
          <div className="mt-4">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Leveringstype
            </label>

            {/* Regular Delivery */}
            <input
              type="radio"
              name="deliveryType"
              checked={customerDetails.deliveryType === "regular"}
              onChange={() => handleInputChange("deliveryType", "regular")}
              className="h-4 w-4 text-green-600 border-gray-300"
              id="regularDelivery"
            />
            <label htmlFor="regularDelivery" className="ml-2 text-sm text-gray-700">
              Regelmæssig levering
            </label>

            <br />

            {/* Express Delivery */}
            {/* {expressConfig.active && (
              <>
                <input
                  type="radio"
                  name="deliveryType"
                  checked={customerDetails.deliveryType === "express"}
                  onChange={() => handleInputChange("deliveryType", "express")}
                  className="h-4 w-4 text-green-600 border-gray-300"
                  id="expressDelivery"
                />
                <label htmlFor="expressDelivery" className="ml-2 text-sm font-bold text-green-700">
                  Ekspres levering – estimeret leveringstid (3 uger) +{expressConfig.price} DKK
                </label>
              </>
            )} */}
          </div>


        </div>
      </div>
    );
  };



  // Step 3: Order Confirmation
  const renderOrderConfirmation = () => (
    <div className="overflow-y-auto px-6 py-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Customer Details Summary */}
        <div className="bg-gradient-to-r from-blue-50 to-blue-100/50 rounded-xl p-4 border border-blue-200">
          <div className="flex items-center mb-3">
            <User className="w-4 h-4 text-blue-600 mr-2" />
            <h3 className="text-lg font-bold text-gray-800">Dine oplysninger</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Left Column */}
            <div className="space-y-1">
              <p className="text-sm">
                <span className="font-medium text-gray-700">Navn:</span>{" "}
                {customerDetails.firstName} {customerDetails.lastName}
              </p>
              <p className="text-sm">
                <span className="font-medium text-gray-700">Email:</span>{" "}
                {customerDetails.email}
              </p>
              <p className="text-sm">
                <span className="font-medium text-gray-700">Telefonnr.:</span>{" "}
                {customerDetails.countryCode ? `+${customerDetails.countryCode}` : ''} {customerDetails.phone}
              </p>
              {customerDetails.Skolenavn && (
                <p className="text-sm">
                  <span className="font-medium text-gray-700">Skole navn:</span>{" "}
                  {customerDetails.Skolenavn}
                </p>
              )}
            </div>

            {/* Right Column */}
            <div className="space-y-1">
              <p className="text-sm">
                <span className="font-medium text-gray-700">Adresse:</span>{" "}
                {customerDetails.address}
              </p>
              <p className="text-sm">
                <span className="font-medium text-gray-700">By:</span>{" "}
                {customerDetails.city}, {customerDetails.postalCode}
              </p>
              <p className="text-sm">
                <span className="font-medium text-gray-700">Land:</span>{" "}
                {customerDetails.country}
              </p>
            </div>
          </div>

          {/* Notes Section */}
          {customerDetails.notes && (
            <div className="mt-3 pt-3 border-t border-blue-200">
              <p className="text-sm">
                <span className="font-medium text-gray-700">Bemærkninger til ordren:</span>{" "}
                {customerDetails.notes}
              </p>
            </div>
          )}
        </div>

        {/* Payment Method Selector */}
        {installmentPlan && (() => {
          const downPaymentAmount = installmentPlan.downPaymentAmount || 399;
          const remainingAmount = Math.max(0, finalPrice - downPaymentAmount);
          const installmentsCount = installmentPlan.installments?.length || 0;
          const installmentAmount = installmentsCount > 0 ? (remainingAmount / installmentsCount).toFixed(2) : 0;

          return (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-4 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <CreditCard className="w-4 h-4 text-emerald-700 mr-2" />
                  <h3 className="text-lg font-bold text-gray-800">Vælg betalingsmåde</h3>
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-emerald-600 text-white uppercase tracking-wider">
                  Betal i 3 rater
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {/* Installment Plan Card */}
                <div
                  className={`p-3.5 rounded-lg border-2 transition-all border-emerald-600 bg-white shadow-md`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-gray-900 text-sm">Afdragsordning</span>
                    <input
                      type="radio"
                      name="paymentMethodChoice"
                      checked={true}
                      readOnly
                      className="h-4 w-4 text-emerald-600"
                    />
                  </div>
                  <p className="text-xs text-gray-600">Del betalingen op i {installmentsCount + 1} bider</p>
                  <p className="text-base font-extrabold text-emerald-700 mt-2">
                    I dag: {downPaymentAmount} DKK
                  </p>
                </div>
              </div>

              {/* Installment Details Breakdown */}
              {paymentMethod === 'installment' && (
                <div className="mt-3 p-3 bg-white rounded-lg border border-emerald-200 text-xs space-y-2">
                  <p className="font-bold text-gray-800 border-b border-gray-100 pb-1">
                    Betalingsplan oversigt:
                  </p>
                  <div className="flex justify-between font-semibold text-emerald-800">
                    <span>1. betaling (ved bestilling):</span>
                    <span>{downPaymentAmount} DKK</span>
                  </div>
                  {installmentPlan.installments?.map((row, index) => (
                    <div key={index} className="flex justify-between text-gray-700">
                      <span>{row.label || `${index + 2}. rate`}{row.dueLabel ? ` (${row.dueLabel})` : ''}:</span>
                      <span className="font-semibold">{installmentAmount} DKK</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-gray-900 pt-2 border-t border-gray-100">
                    <span>Samlet ordreværdi:</span>
                    <span className="text-emerald-700">{finalPrice} DKK</span>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Discount Code */}
        {(packageName === 'premium' || packageName === 'luksus') && (
          <div className="bg-gradient-to-r from-violet-50 to-violet-100/50 rounded-xl p-4 border border-violet-200">
            <div className="flex items-center mb-3">
              <Tag className="w-4 h-4 text-violet-600 mr-2" />
              <h3 className="text-lg font-bold text-gray-800">Rabatkode</h3>
            </div>

            {/* {!discountSettings.isEnabled && (
              <div className="mb-3 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-medium leading-relaxed">
                ⚠️ {discountSettings.disabledMessage || 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.'}
              </div>
            )} */}

            <div className="flex gap-2">
              <input
                value={discountCodeInput}
                onChange={(e) => { setDiscountCodeInput(e.target.value.toUpperCase()); setDiscountError(''); }}
                placeholder="Indtast rabatkode"
                className="flex-1 px-4 py-2 rounded-lg border border-violet-200 text-sm font-medium uppercase"
                disabled={!!appliedDiscount}
              />
              <button
                type="button"
                onClick={handleApplyDiscount}
                disabled={discountLoading || !!appliedDiscount || !discountCodeInput.trim()}
                className="px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-bold hover:bg-violet-700 disabled:opacity-50"
              >
                {discountLoading ? '...' : appliedDiscount ? 'Anvendt' : 'Anvend'}
              </button>
              {(discountCodeInput || appliedDiscount || discountError) && (
                <button
                  type="button"
                  onClick={handleClearDiscount}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-sm font-semibold transition-colors"
                  title="Ryd rabatkode"
                >
                  Ryd
                </button>
              )}
            </div>
            {discountError && <p className="text-red-600 text-xs mt-2">{discountError}</p>}
            {appliedDiscount && (
              <p className="text-emerald-700 text-sm font-semibold mt-2">
                Rabat anvendt: −{appliedDiscount.discountAmount?.toFixed(2)} DKK
              </p>
            )}
          </div>
        )}

        {/* Product Configuration Summary */}
        <div className="bg-gradient-to-r from-green-50 to-green-100/50 rounded-xl p-4 border border-green-200">
          <div className="flex items-center mb-3">
            <Package className="w-4 h-4 text-green-600 mr-2" />
            <h3 className="text-lg font-bold text-gray-800">Opsummering af huevalg</h3>
          </div>
          <div className="space-y-3">
            {Object.entries(selectedOptions).map(([category, options]) => {
              const filteredOptions = filterOptions(options);
              if (Object.keys(filteredOptions).length === 0) return null;

              return (
                <div key={category} className="bg-white rounded-lg p-3 border border-green-100">
                  <h4 className="font-bold text-gray-800 text-sm capitalize mb-1">
                    {category.replace(/([A-Z])/g, ' $1').trim()}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {Object.entries(filteredOptions).map(([key, value]) => (
                      <div key={key} className="flex justify-between text-xs">
                        <span className="text-gray-600 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                        {/*zee*/}
                        <span className="font-medium text-gray-900">
                          {typeof value === "string" && value.startsWith("data:image") ? (
                            <div className="flex flex-col items-end">
                              <img
                                src={value}
                                alt="Uploadet billede"
                                className="w-10 h-10 object-cover rounded border border-gray-200"
                              />
                              <span className="text-[9px] text-gray-500">Billede uploadet</span>
                            </div>
                          ) : (
                            formatValue(value, category, key)
                          )}
                        </span>
                        {/*zee*/}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
  const renderThankYouPage = () => (
    <div className="overflow-y-auto px-6 py-8">
      <div className="max-w-2xl mx-auto text-center">
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-green-100 rounded-full">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">Thank You for Your Order!</h2>
        <p className="text-gray-600 mb-6">
          Your custom cap configuration has been received successfully. We'll send a confirmation email to{' '}
          <span className="font-medium text-green-600">{customerDetails.email}</span> shortly.
        </p>

        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-600 mb-1">Order Reference</p>
          <p className="font-bold text-gray-900">{orderDate}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => {
              handleResetModal();
              window.location.href = "https://shop.studentlife.dk/homepage-duplicate-95/";
              onClose()

            }}
            className="flex items-center justify-center px-6 py-3 bg-white border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-all duration-200"
          >
            <ShoppingCart className="w-5 h-5 mr-2" />
            Fortsæt med at handle
          </button>

          <button
            onClick={() => {
              handleResetModal();
              if (onContinueConfiguring) {
                onContinueConfiguring();
              }
            }}
            className="flex items-center justify-center px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg font-medium hover:from-green-700 hover:to-green-800 transition-all duration-200"
          >
            <Settings className="w-5 h-5 mr-2" />
            Keep Configuring
          </button>
        </div>
      </div>
    </div>
  );
  // Get step content
  // Get step content
  const getStepContent = () => {
    if (orderComplete) {
      return renderThankYouPage();
    }

    switch (currentStep) {
      case 0:
        return renderQuoteReview();
      case 1:
        return renderCustomerDetails();
      case 2:
        return renderOrderConfirmation();
      default:
        return renderQuoteReview();
    }
  };

  // Get step icon
  const getStepIcon = (step) => {
    if (orderComplete) return CheckCircle;

    switch (step) {
      case 0:
        return Package;
      case 1:
        return User;
      case 2:
        return CreditCard;
      default:
        return Package;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[26px] overflow-hidden w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_12px_48px_rgba(0,0,0,0.18)] border border-[#d6d9db] animate-in slide-in-from-bottom duration-500">
        {/* Modal Header with Step Indicator */}
        <div className="relative bg-[#eef7f7] border-b border-[#d6e6e7]">
          <div className="relative p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-gradient-to-r from-green-600 to-green-700 rounded-xl shadow-lg">
                  {React.createElement(getStepIcon(currentStep), { className: "w-5 h-5 text-white" })}
                </div>
                <div>
                  <h2 className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                    {orderComplete ? 'Order Complete' : steps[currentStep]}
                  </h2>
                  {!orderComplete && (
                    <p className="text-gray-600 text-sm mt-1 flex items-center">
                      <CheckCircle className="w-3 h-3 mr-1 text-green-600" />
                      Step {currentStep + 1} of {steps.length}
                    </p>
                  )}
                </div>
              </div>
              {!orderComplete && (
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 hover:scale-110 group"
                >
                  <X className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
                </button>
              )}
            </div>

            {/* Step Progress Indicator - Only show if not on thank you page */}
            {!orderComplete && (
              <div className="w-full overflow-x-hidden">
                <div className="flex items-center space-x-3 flex-wrap md:flex-nowrap gap-y-2 md:gap-y-0">
                  {steps.map((step, index) => (
                    <div key={step} className="flex items-center min-w-0">

                      <div
                        className={`flex items-center justify-center w-6 h-6 rounded-full border-2 transition-all duration-200 flex-shrink-0
              ${index <= currentStep
                            ? 'bg-green-600 border-green-600 text-white'
                            : 'border-gray-300 text-gray-400'
                          }`}
                      >
                        {index < currentStep ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : (
                          <span className="text-xs font-bold">{index + 1}</span>
                        )}
                      </div>

                      <span
                        className={`ml-1 text-xs font-medium
              truncate max-w-[80px]
              md:truncate-none md:max-w-none
              ${index <= currentStep ? 'text-green-700' : 'text-gray-400'}
            `}
                        title={step}
                      >
                        {step}
                      </span>

                      {index < steps.length - 1 && (
                        <div
                          className={`w-6 h-0.5 mx-2 flex-shrink-0
                ${index < currentStep ? 'bg-green-600' : 'bg-gray-300'}
              `}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-auto">
          {getStepContent()}
        </div>

        {/* Enhanced Footer with Step Navigation - Only show if not on thank you page */}
        {!orderComplete && (
          <div className="bg-white border-t border-[#e5ecec] px-6 py-5">
            {/* Price Section - Show on all steps */}
            <div className="bg-[#eef7f7] rounded-[18px] p-4 mb-4 border border-[#cce2e3]">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-base font-bold text-gray-900">
                    {paymentMethod === 'installment' && !!installmentPlan ? 'At betale nu' : 'Din pris'}
                  </span>
                  <p className="text-gray-600 text-xs mt-1">
                    {paymentMethod === 'installment' && !!installmentPlan
                      ? '1. betaling (ved bestilling)'
                      : `Inkluderet forsendelse og gebyr (${deliverySettings[country] || 79} DKK)`}
                  </p>
                  {appliedDiscount && (
                    <p className="text-violet-600 text-xs mt-1 font-semibold">
                      Rabat: −{discountAmount.toFixed(2)} DKK
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent">
                    {paymentMethod === 'installment' && !!installmentPlan
                      ? (installmentPlan.downPaymentAmount || 399).toFixed(2)
                      : finalPrice}
                  </span>

                  <span className="text-base font-semibold text-green-600 ml-1">DKK</span>
                </div>
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex gap-3 flex-1">
                {currentStep > 0 && (
                  <button
                    onClick={() => setCurrentStep(prev => prev - 1)}
                    className="flex items-center px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium text-sm hover:border-gray-400 hover:bg-gray-50 transition-all duration-200"
                  >
                    <ArrowLeft className="w-4 h-4 mr-1" />
                    Tilbage
                  </button>
                )}

                {currentStep === 0 && (
                  <button
                    onClick={onClose}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium text-sm hover:border-gray-400 hover:bg-gray-50 transition-all duration-200"
                  >
                    Fortsæt med at designe
                  </button>
                )}
              </div>

              {currentStep < steps.length - 1 ? (
                <button
                  onClick={() => {
                    if (currentStep === 0) {
                      if (!discountSettings.isEnabled && discountCodeInput.trim()) {
                        setDiscountError(discountSettings.disabledMessage || 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.');
                        return;
                      }
                    }
                    if (currentStep === 1) {
                      if (!validateCustomerDetails()) {
                        return;
                      }

                      const customerName = `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim();
                      const cleanCountryCode = (customerDetails.countryCode || '').replace(/\D/g, '');
                      const cleanPhone = (customerDetails.phone || '').replace(/\D/g, '');
                      const fullPhone = cleanCountryCode && cleanPhone ? `+${cleanCountryCode}${cleanPhone}` : cleanPhone;

                      identifyVisitor('graduation_cap', 'gradcap_configurator', {
                        name: customerName,
                        firstName: customerDetails.firstName,
                        lastName: customerDetails.lastName,
                        email: customerDetails.email,
                        phone: cleanPhone,
                        fullPhone: fullPhone,
                        school: customerDetails.Skolenavn,
                        schoolName: customerDetails.Skolenavn,
                        educationType: program,
                        package: packageName,
                        address: customerDetails.address,
                        city: customerDetails.city,
                        postalCode: customerDetails.postalCode,
                        country: customerDetails.country,
                        notes: customerDetails.notes,
                      });

                      pushEvent('add_shipping_info', {
                        value: finalPrice, currency: 'DKK', shipping_tier: customerDetails.deliveryType,
                        coupon: appliedDiscount?.discount?.code,
                      });
                    }
                    setCurrentStep(prev => prev + 1);
                  }}
                  className="flex-1 bg-gradient-to-r from-green-600 via-green-600 to-green-700 text-white py-2 px-4 rounded-lg font-medium text-sm hover:from-green-700 hover:to-green-800 transition-all duration-300 shadow-md hover:shadow-lg relative overflow-hidden group"
                >
                  <span className="relative z-10 flex items-center justify-center">
                    Fortsæt
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-green-700 to-green-800 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </button>
              ) : (
                <button
                  onClick={handleConfirmOrder}
                  disabled={isLoading}
                  className="flex-1 bg-gradient-to-r from-green-600 via-green-600 to-green-700 text-white py-2 px-4 rounded-lg font-medium text-sm hover:from-green-700 hover:to-green-800 transition-all duration-300 shadow-md hover:shadow-lg relative overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="relative z-10 flex items-center justify-center">
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Godkend ordre og betal
                      </>
                    )}
                  </span>
                  {!isLoading && (
                    <div className="absolute inset-0 bg-gradient-to-r from-green-700 to-green-800 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuoteModal;