import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { getBaseUrl } from "../services/marketing.api";
import img1 from "../assets/menuCapPics/1.webp";
import img2 from "../assets/menuCapPics/2.webp";
import img3 from "../assets/menuCapPics/3.webp";
import img4 from "../assets/menuCapPics/4.webp";
import img5 from "../assets/menuCapPics/5.webp";
import img6 from "../assets/menuCapPics/6.webp";
import img7 from "../assets/menuCapPics/7.webp";
import img8 from "../assets/menuCapPics/8.webp";
import img9 from "../assets/menuCapPics/9.webp";


import LOGO from "../assets/Student Life.png";
// import img10 from '../assets/logo.jpeg';
import EducationalTape from "../Components/EducationalTape";
import Embroidery from "../Components/Embroidery";
import Cover from "../Components/Cover";
import Shade from "../Components/Shade";
import Foer from "../Components/Foer";
import ExtraCover from "../Components/ExtraCover";
import Accessories from "../Components/Accessories";
import Size from "../Components/Size";
import Bows from "../Components/Bows";
import QuoteModal from "../Components/Modal";
import RefreshNotice from "../Components/RefreshNotice";
import { useIdle } from "../hooks/useIdle";
import { saveDesign, loadDesign, matchesDefaults, hasSavedAccessories, saveSteps, loadSteps } from "../lib/designStorage";
import { rememberDesignUrl } from "../lib/designUrl";
import { sendSavedDesign, bandMaterialMessage, topEdgeMessage } from "../utils/savedDesign";
import { useSearchParams } from "react-router-dom";
import { ChevronUp, ChevronDown, Box, Loader2, AlertCircle, Check } from "lucide-react";

import HHX from "../Default/HHX";
import HTX from "../Default/HTX";
import STX from "../Default/STX";
import STU from "../Default/STU";
import Landmand from "../Default/Landmand";
import HF from "../Default/HF";
import EUX from "../Default/EUX";
import EUD from "../Default/EUD";
import sosuassistent from "../Default/sosuassistent";
import sosuhjælper from "../Default/sosuhjælper";
import frisør from "../Default/frisør";
import kosmetolog from "../Default/kosmetolog";
import pædagog from "../Default/pædagog";
import pau from "../Default/pau";
import ernæringsassistent from "../Default/ernæringsassistent";
import { getTilbehorForTier, syncTilbehorToIframes } from "../utils/tilbehorDefaults";
import { sendToActiveIframe } from "../utils/iframeMessenger";
import { useProgressTracking } from "../hooks/useProgressTracking";
import { pushEvent, identifyVisitor } from "../lib/tracking";
import { getDesignContext, markDesignStarted, takePackageSelection } from '../lib/designContext';
import { analyticsAllowed } from '../lib/consent';
import { isTrustedFrameMessage, classifyFrameFailure } from '../lib/trackingContract';
import { getActiveIframe } from '../utils/iframeMessenger';
import { rememberSchoolFromUrl, getRememberedSchool } from '../lib/schools.js';

// The logo PNG has a lot of transparent padding (ink sits low in the image).
// Crop to the ink box so the mark is perfectly centred wherever it is used.
const LogoMark = ({ height = 44, dark = true, className = "" }) => (
  <span
    className={`block overflow-hidden flex-shrink-0 ${className}`}
    style={{ height, width: height * (3366 / 1218), position: "relative" }}
  >
    <img
      src={LOGO}
      alt="Student Life"
      draggable={false}
      style={{
        position: "absolute",
        width: "148.54%",
        maxWidth: "none",
        left: "-21.95%",
        top: `${-(2184 / 3366) * height * (3366 / 1218)}px`,
        filter: dark ? "brightness(0)" : "none",
        userSelect: "none",
      }}
    />
  </span>
);

const getInnerImagePostMessage = (options) => {
  const foer = options?.FOER;
  if (!foer) return "inner image no";
  const layout = foer['Indvendigt foer billede layout'];
  const img = foer['Indvendigt foer billede'];
  const hasImage = (Array.isArray(layout) && layout.length > 0) ||
    (Array.isArray(img) && img.length > 0) ||
    (typeof img === 'string' && img.trim().length > 0 && img !== 'Ingen');
  return hasImage ? "inner image yes" : "inner image no";
};

const StudentDashboard = () => {
  const [activeMenu, setActiveMenu] = useState("KOKARDE");
  const headerNavRef = useRef(null);
  const desktopScrollRef = useRef(null);
  const mobileScrollRef = useRef(null);

  useEffect(() => {
    const el = headerNavRef.current?.querySelector('[data-active="true"]');
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [activeMenu]);

  // Always reset config panel scroll to the top when switching pages/tabs (mobile & desktop)
  useEffect(() => {
    const resetScroll = () => {
      if (desktopScrollRef.current) desktopScrollRef.current.scrollTop = 0;
      if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 0;
      window.scrollTo(0, 0);
    };
    resetScroll();
    const raf = requestAnimationFrame(resetScroll);
    return () => cancelAnimationFrame(raf);
  }, [activeMenu]);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  {/* jjjjjjjjjjjj */ }
  const activeMenuRef = useRef(activeMenu);
  useEffect(() => { activeMenuRef.current = activeMenu; }, [activeMenu]);

  useEffect(() => {
    const handleClick = (e) => {
      const desktopPanel = document.getElementById('desktop-config-panel');
      const mobilePanel = document.getElementById('mobile-config-panel');

      if ((!desktopPanel || !desktopPanel.contains(e.target)) &&
        (!mobilePanel || !mobilePanel.contains(e.target))) {
        return;
      }

      const btn = e.target.closest('button');
      if (btn) {
        let headingText = "unknown";
        const flexContainer = btn.closest('.flex');
        if (flexContainer) {
          let sibling = flexContainer.previousElementSibling;
          while (sibling && !sibling.innerText) {
            sibling = sibling.previousElementSibling;
          }
          if (sibling) {
            headingText = sibling.innerText.trim().slice(0, 30);
          }
        }

        const groupKey = `${activeMenuRef.current}-${headingText}`;

        if (activeMenuRef.current === "KOKARDE" || activeMenuRef.current === "UDDANNELSESBÅND" || activeMenuRef.current === "BRODERI" || activeMenuRef.current === "BETRÆK" || activeMenuRef.current === "SKYGGE" || activeMenuRef.current === "FOER" || activeMenuRef.current === "EKSTRA BETRÆK" || activeMenuRef.current === "TILBEHØR" || activeMenuRef.current === "STØRRELSE") return;

        const msg = `${activeMenuRef.current} camera`;
        console.log("Sending group camera msg:", msg, "for group:", groupKey);

        sendToActiveIframe(msg);
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  {/* jjjjjjjjjjjj */ }
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const isIdle = useIdle(isQuoteModalOpen);
  const [isPreviewLost, setIsPreviewLost] = useState(false);
  const [searchParams] = useSearchParams();
  const programFixMap = {
    sosuhjaelper: "sosuhjælper",
    frisoer: "frisør",
    ernaeringsassistent: "ernæringsassistent",
    ernaeringsassisten: "ernæringsassistent",
    ernæringsassisten: "ernæringsassistent",
    ernæringsassistent: "ernæringsassistent",
    paedagog: "pædagog",
  };

  const rawProgram = searchParams.get("program");
  const program = programFixMap[rawProgram] ?? rawProgram;

  const rawPackageName = searchParams.get("package") || searchParams.get("pakke") || "standard";
  const packageName = ({ basic: 'basichue', luxury: 'luksus' })[rawPackageName] || rawPackageName;
  useEffect(() => {
    // School picked on studentlife.dk (?school=), used to pre-fill the checkout form.
    rememberSchoolFromUrl(searchParams.toString());
    const start = () => {
      if (!analyticsAllowed()) return;
      const { first, context } = markDesignStarted();
      const packageSelection = takePackageSelection();
      if (packageSelection) pushEvent('package_selected', { ...packageSelection, package_selection_source: 'explicit_query' });
      if (first) {
        identifyVisitor('graduation_cap', 'gradcap_configurator', { educationType: context.education_type, package: context.cap_package, ...(getRememberedSchool() ? { school: getRememberedSchool() } : {}) });
        pushEvent('configurator_started', context);
        // view_item is sent separately once the real price is known (see below).
      }
    };
    start();
    window.addEventListener('studentlife:consent_changed', start);
    return () => window.removeEventListener('studentlife:consent_changed', start);
  }, [searchParams]);

  const [isConfigOpen] = useState(true);
  const [globalEmblem, setGlobalEmblem] = useState({
    name: "Guld",
    value: "Guld",
    color: "#FCD34D",
  });
  const [isAppReady, setIsAppReady] = useState(false);
  const [isIframeLoaded, setIsIframeLoaded] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [showBlurEffect, setShowBlurEffect] = useState(false);
  const [, setExtraCoverReset] = useState(false);

  const [errors, setErrors] = useState({});

  // Complete state for all components
  const initialoption = () => {
    switch (program?.toLowerCase()) {
      case "hhx":
        return HHX;
      case "htx":
        return HTX;
      case "stx":
        return STX;
      case "stu":
        return STU;
      case "landmand":
        return Landmand;
      case "hf":
        return HF;
      case "eux":
        return EUX;
      case "eud":
        return EUD;
      case "sosuassistent":
        return sosuassistent;
      case "sosuhjælper":
        return sosuhjælper;
      case "frisør":
        return frisør;
      case "kosmetolog":
        return kosmetolog;
      case "pau":
        return pau;
      case "ernæringsassistent":
      case "ernæringsassisten":
        return ernæringsassistent;
      case "pædagog":
        return pædagog;
      default:
        return {};
    }
  };

  const restoredDesignRef = useRef(false);
  const designSavedRef = useRef('none');
  const prevPackageKeyRef = useRef(null);
  const [selectedOptions, setSelectedOptions] = useState(() => {
    const saved = loadDesign(getDesignContext().design_id);
    const defaults = initialoption();
    if (saved && matchesDefaults(saved, defaults)) { restoredDesignRef.current = true; return saved; }
    return defaults;
  });
  useEffect(() => {
    designSavedRef.current = saveDesign(getDesignContext().design_id, selectedOptions, prevPackageKeyRef.current);
  }, [selectedOptions]);
  // The order needs a size: after a refresh, the saved one counts.
  const [sizeFlag, setSizeFlag] = useState(() => (selectedOptions.STØRRELSE?.['Vælg størrelse'] ?? 'No') !== 'No');
  // Steps the user has opened / worked on -> they keep a tick (UI only)
  const [visitedSteps, setVisitedSteps] = useState(() => new Set(["KOKARDE", ...(restoredDesignRef.current ? loadSteps(getDesignContext().design_id) : [])]));
  useEffect(() => {
    setVisitedSteps((prev) => (prev.has(activeMenu) ? prev : new Set(prev).add(activeMenu)));
  }, [activeMenu]);
  useEffect(() => {
    saveSteps(getDesignContext().design_id, visitedSteps);
  }, [visitedSteps]);

  const [dynamicConfig, setDynamicConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [installmentPlans, setInstallmentPlans] = useState([]);

  useEffect(() => {
    // A server that never answers must not keep the customer on the spinner; a late answer is still used.
    const giveUpWaiting = setTimeout(() => setConfigLoading(false), 15000);
    const fetchConfig = async () => {
      try {
        const res = await fetch(`${getBaseUrl()}/marketing/configurator-settings`);
        if (res.ok) {
          const data = await res.json();
          setDynamicConfig(data);
        }
      } catch (err) {
        console.error('Failed to load config:', err);
      } finally {
        setConfigLoading(false);
      }
    };
    const fetchInstallmentPlans = async () => {
      try {
        const res = await fetch(`${getBaseUrl()}/marketing/installment-plans`);
        if (res.ok) {
          const data = await res.json();
          setInstallmentPlans(data);
        }
      } catch (err) {
        console.error('Failed to fetch installment plans:', err);
      }
    };
    fetchConfig();
    fetchInstallmentPlans();
    return () => clearTimeout(giveUpWaiting);
  }, []);

  const matchingInstallmentPlan = (packageName === 'standard' || packageName === 'basichue' || searchParams.get("installment") !== 'yes') ? undefined : installmentPlans.find(plan => {
    const progMatch = plan.program === 'all' || (plan.program || '').toLowerCase() === (program || '').toLowerCase();
    const tierMatch = plan.packageTier === 'all' || (plan.packageTier || '').toLowerCase() === (packageName || 'standard').toLowerCase();
    return progMatch && tierMatch;
  });

  useEffect(() => {
    if (!isAppReady) return;

    const tier =
      packageName === "luksus" || packageName === "premium"
        ? packageName
        : "standard";
    const packageKey = `${program}-${tier}`;
    if (prevPackageKeyRef.current === packageKey) return;
    const isFirstRun = prevPackageKeyRef.current === null;
    prevPackageKeyRef.current = packageKey;
    // After a refresh, keep the accessories the customer already chose.
    if (isFirstRun && restoredDesignRef.current && hasSavedAccessories(getDesignContext().design_id, packageKey)) return;

    const baseTilbehor = initialoption().TILBEHØR || {};
    const newTilbehor = getTilbehorForTier(tier, baseTilbehor);

    setSelectedOptions((prev) => ({
      ...prev,
      TILBEHØR: newTilbehor,
    }));

    if (activeMenuRef.current === "TILBEHØR") {
      syncTilbehorToIframes(newTilbehor);
    }
  }, [packageName, isAppReady, program]);

  useEffect(() => {
    if (!isAppReady || activeMenu !== "TILBEHØR") return;
    syncTilbehorToIframes(selectedOptions.TILBEHØR);
  }, [activeMenu, isAppReady]);



  // ---------------- LUKSUS ----------------


  // ---------------- PREMIUM ----------------


  let prices = dynamicConfig?.priceConfig?.[packageName || 'standard'] || {};

  const getDeliveryFee = () => {
    if (!dynamicConfig?.deliveryCharges) return 79;
    const progKey = Object.keys(dynamicConfig.deliveryCharges).find(k => k.toLowerCase() === (program || '').toLowerCase()) || program;
    return dynamicConfig.deliveryCharges[progKey]?.Denmark || dynamicConfig.deliveryCharges['STX']?.Denmark || 79;
  };

  const getProgramFlags = () => {
    if (!dynamicConfig?.programFlags) return [];
    const progKey = Object.keys(dynamicConfig.programFlags).find(k => k.toLowerCase() === (program || '').toLowerCase());
    return (progKey && dynamicConfig.programFlags[progKey]) || dynamicConfig.programFlags[(program || '').toUpperCase()] || [];
  };

  const calculateTotalPrice = () => {
    let total = 0;

    // Helper: calculate price for text-based fields
    const calcTextPrice = (text, pricing) => {
      if (!text || !pricing) return 0;
      const base = pricing.base || 0;
      const perChar = pricing.perChar || 0;
      return base + perChar * text.length;
    };

    const isExtraOptionsSelected =
      selectedOptions.EKSTRABETRÆK?.Tilvælg == "Yes";

    // Track special case for SKYGGE lines
    let skyggeLinesSelected = false;

    const standardPrices = dynamicConfig?.priceConfig?.['standard'] || {};

    for (const category in selectedOptions) {
      const categoryOptions = selectedOptions[category];
      let categoryPrices = prices[category] || standardPrices[category];

      if (!categoryPrices) continue;

      for (const optionKey in categoryOptions) {
        const value = categoryOptions[optionKey];
        let optionPrices = categoryPrices[optionKey] ?? standardPrices[category]?.[optionKey];

        if (!optionPrices) continue;

        if (category == "EKSTRABETRÆK" && !isExtraOptionsSelected) {
          continue;
        }

        // Basic cap default Shiny/Blank visor has no surcharge
        if (packageName === "basichue" && category === "SKYGGE" && optionKey === "Type") {
          continue;
        }

        // Special case: For landmand and stu programs, Viskose is the default lining and should be free (0 surcharge)
        if (
          (program?.toLowerCase() === "landmand" || program?.toLowerCase() === "stu") &&
          category === "FOER" &&
          optionKey === "Foer" &&
          (value === "Viskose" || value?.value === "Viskose")
        ) {
          continue;
        }

        // Special case: SKYGGE lines (1–3)
        if (
          category === "SKYGGE" &&
          [
            "Skyggegravering Line 1",
            "Skyggegravering Line 2",
            "Skyggegravering Line 3",
          ].includes(optionKey)
        ) {
          if (typeof value === "string" && value.trim() !== "") {
            skyggeLinesSelected = true;
          }
          continue; // Skip normal pricing, we'll handle later
        }

        // Do NOT continue for other colors, let normal pricing handle them

        // Case 1: text-based pricing (base + perChar)
        if (typeof value === "string" && optionPrices.base !== undefined) {
          total += calcTextPrice(value, optionPrices);
        }

        // Case 2: direct match
        else if (
          typeof value === "string" &&
          optionPrices[value] !== undefined
        ) {
          total += optionPrices[value];
        }

        // Case 3: object with .value
        else if (value?.value && optionPrices[value.value] !== undefined) {
          total += optionPrices[value.value];
        }

        // Case 4: number-based (like size)
        else if (typeof value === "number" && optionPrices.base !== undefined) {
          const base = optionPrices.base || 0;
          const perMM = optionPrices.perMM || 0;
          total += base + value * perMM;
        }
      }
    }

    // ✅ Apply only once if any line is selected
    if (skyggeLinesSelected && packageName !== "premium") {
      total += 99;
    }

    // Add dynamic flags cost from TILBEHØR
    if (selectedOptions.TILBEHØR?.selectedFlags) {
      selectedOptions.TILBEHØR.selectedFlags.forEach((flag, index) => {
        if (packageName === "premium") {
          // All flags free in premium
        } else if (packageName === "luksus") {
          // 1st flag (index 0) is free, 2nd flag (index 1) adds price
          if (index > 0 && flag.price) {
            total += flag.price;
          }
        } else {
          // Standard / Basichue: all flags charged
          if (flag.price) {
            total += flag.price;
          }
        }
      });
    }

    // Add KOKARDE flag price (from Flag section)
    if (selectedOptions.KOKARDE?.Flag?.price) {
      total += selectedOptions.KOKARDE.Flag.price;
    }

    ////////////////////////////////////zee///////////////////////////////////////

    // Package base price
    let iniialPrice = 0;

    // Attempt to read from dynamicConfig
    const progKey = program ? (Object.keys(dynamicConfig?.basePrices || {}).find(k => k.toLowerCase() === program.toLowerCase()) || program) : 'STX';

    if (dynamicConfig?.basePrices && dynamicConfig.basePrices[progKey] && dynamicConfig.basePrices[progKey][packageName] !== undefined) {
      iniialPrice = dynamicConfig.basePrices[progKey][packageName];
    } else {
      // Fallback if not configured
      const programsWithSurcharge = ["stx", "hf", "hhx", "htx"];
      const hasSurcharge = programsWithSurcharge.includes(program?.toLowerCase());

      if (packageName === "standard") iniialPrice = 449;
      else if (packageName === "basichue") iniialPrice = 179;
      else if (packageName === "luksus") iniialPrice = hasSurcharge ? 1595 : 995;
      else if (packageName === "premium") iniialPrice = hasSurcharge ? 2450 : 1850;
    }

    if (packageName === "basichue") {
      const front = selectedOptions["UDDANNELSESBÅND"]?.['Broderi foran'] || '';
      const name = selectedOptions.BRODERI?.['Navne broderi'] || '';
      const school = selectedOptions.BRODERI?.['Skolebroderi'] || '';

      if (front.trim() !== '' || name.trim() !== '' || school.trim() !== '') {
        const activePrices = prices || standardPrices;
        let frontPrice = 0, namePrice = 0, schoolPrice = 0;

        if (front.trim() !== '') {
          const frontPricing = activePrices["UDDANNELSESBÅND"]?.['Broderi foran'] || standardPrices["UDDANNELSESBÅND"]?.['Broderi foran'];
          if (frontPricing) {
            frontPrice = calcTextPrice(front, frontPricing);
          }
        }
        if (name.trim() !== '') {
          const namePricing = activePrices.BRODERI?.['Navne broderi'] || standardPrices.BRODERI?.['Navne broderi'];
          if (namePricing) {
            namePrice = calcTextPrice(name, namePricing);
          }
        }
        if (school.trim() !== '') {
          const schoolPricing = activePrices.BRODERI?.['Skolebroderi'] || standardPrices.BRODERI?.['Skolebroderi'];
          if (schoolPricing) {
            schoolPrice = calcTextPrice(school, schoolPricing);
          }
        }

        const bundlePrice = (dynamicConfig?.basichueBundlePrices?.[progKey] !== undefined)
          ? parseFloat(dynamicConfig.basichueBundlePrices[progKey])
          : (parseFloat(dynamicConfig?.basichueBundlePrice) || 220);

        total = total - frontPrice - namePrice - schoolPrice + bundlePrice;
      }
    }

    ////////////////////////////////////zee///////////////////////////////////////

    ///zee///
    const deliveryFee = getDeliveryFee();
    if (packageName === "premium") {
      return iniialPrice + deliveryFee;
    }
    return total + iniialPrice + deliveryFee;
    ///zee///
  };

  const menuItems = [
    { name: "KOKARDE", icon: img1 },
    { name: "UDDANNELSESBÅND", icon: img2 },
    { name: "BRODERI", icon: img3 },
    { name: "BETRÆK", icon: img4 },
    { name: "SKYGGE", icon: img5 },
    { name: "FOER", icon: img6 },
    { name: "EKSTRABETRÆK", icon: img7 },
    { name: "TILBEHØR", icon: img8 },
    { name: "STØRRELSE", icon: img9 },
  ];

  const progKey = program ? program.toUpperCase() : 'STX';
  const visibilityConfig = dynamicConfig?.programOptionVisibility?.[progKey] || {};

  const visibleSteps = useMemo(() => {
    return menuItems
      .filter((item) => visibilityConfig?.[item.name] !== false)
      .map((item) => item.name);
  }, [visibilityConfig]);

  // view_item carries the actual displayed price, so it waits for the price config.
  // Sent once per design; a 0 DKK price is never reported as the product value.
  const viewItemSentRef = useRef(new Set());
  useEffect(() => {
    if (!dynamicConfig?.priceConfig || !analyticsAllowed()) return;
    const context = getDesignContext();
    if (!context.design_id || viewItemSentRef.current.has(context.design_id)) return;
    const value = calculateTotalPrice();
    if (!(value > 0)) return;
    viewItemSentRef.current.add(context.design_id);
    pushEvent('view_item', { ...context, value, currency: 'DKK' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dynamicConfig, selectedOptions, searchParams]);

  const { markCompleted } = useProgressTracking({
    activeStep: activeMenu,
    steps: visibleSteps,
    configuratorName: 'gradcap_configurator',
    packageName: getDesignContext().cap_package,
    program,
  });

  const userActionRef = useRef(false);
  useEffect(() => {
    const capture = event => {
      if (!event.isTrusted) return;
      const inPanel = ['desktop-config-panel', 'mobile-config-panel'].some(id => document.getElementById(id)?.contains(event.target));
      if (!inPanel) return;
      userActionRef.current = true;
      queueMicrotask(() => { userActionRef.current = false; });
    };
    const events = ['click', 'change', 'input', 'keydown'];
    events.forEach(name => document.addEventListener(name, capture, true));
    return () => events.forEach(name => document.removeEventListener(name, capture, true));
  }, []);

  // Generic handler for all option changes
  const handleOptionChange = useCallback((section, keyOrValue, maybeValue) => {
    // Personal embroidery text and uploaded photos are never analytics values.
    const key = typeof keyOrValue === 'string' ? keyOrValue : 'selection';
    const sensitive = /broder|billede|tekst|text|navn|skole|gravering|line|quote/i.test(key) || section === 'BRODERI';
    if (userActionRef.current) pushEvent('configurator_option_selected', {
      section, option_key: key,
      option_value: sensitive || typeof maybeValue === 'object' ? 'customized' : String(maybeValue ?? 'selected').slice(0, 80),
    });
    setSelectedOptions((prev) => ({
      ...prev,
      [section]:
        maybeValue !== undefined
          ? { ...prev[section], [keyOrValue]: maybeValue }
          : keyOrValue,
    }));
  }, []);

  // Function to collect all selected options
  const collectSelectedOptions = useCallback(() => {
    console.log("Sending message to iframe on Godkend og Betal:", "Tilvælg:no");
    sendToActiveIframe("Tilvælg:no");
    ["preview-iframe", "preview-iframe2"].forEach((id) => {
      const iframe = document.getElementById(id);
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage("Tilvælg:no", "*");
      }
    });
    const totalPrice = calculateTotalPrice();
    pushEvent('add_to_cart', {
      value: totalPrice,
      currency: 'DKK',
      package: getDesignContext().cap_package,
      program: program,
      items: [{
        item_id: packageName || 'gradcap_custom',
        item_name: `Studenterhue (${packageName || 'Standard'})`,
        price: totalPrice,
        quantity: 1
      }]
    }, 'gradcap_configurator');

    markCompleted({
      total_price: totalPrice,
    });
    rememberDesignUrl();
    setIsQuoteModalOpen(true);
  }, [markCompleted, calculateTotalPrice, packageName, program]);

  useEffect(() => {
    if (isIframeLoaded && isAppReady && program) {
      sendProgramToIframe();
    }
  }, [program, isIframeLoaded, isAppReady, packageName]);

  useEffect(() => {
    if (isIframeLoaded) {
      const innerMsg = getInnerImagePostMessage(selectedOptions);
      sendToActiveIframe(innerMsg);
      ["preview-iframe", "preview-iframe2"].forEach((id) => {
        const iframe = document.getElementById(id);
        if (iframe?.contentWindow) {
          iframe.contentWindow.postMessage(innerMsg, "*");
        }
      });
    }
  }, [selectedOptions?.FOER, isIframeLoaded]);

  const sendProgramToIframe = () => {
    const message = bandMaterialMessage(selectedOptions.UDDANNELSESBÅND, program);
    console.log("Sending message to active iframe:", message);
    sendToActiveIframe(message);

    if (packageName === "standard" || packageName === "basichue") {
      const penMsg = "Accessories Huekuglepen:no";
      console.log("Sending pen message to active iframe:", penMsg);
      sendToActiveIframe(penMsg);
    } else if (packageName === "premium" || packageName === "luksus") {
      const penMsg = "Accessories Huekuglepen:yes";
      console.log("Sending pen message to active iframe:", penMsg);
      sendToActiveIframe(penMsg);
    }

    const innerMsg = getInnerImagePostMessage(selectedOptions);
    console.log("Sending inner image message to active iframe:", innerMsg);
    sendToActiveIframe(innerMsg);
    ["preview-iframe", "preview-iframe2"].forEach((id) => {
      const iframe = document.getElementById(id);
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(innerMsg, "*");
      }
    });
  };

  const reportedFailuresRef = useRef(new Set());
  const frameStartedAt = useRef(Date.now());

  const reportIframeFailure = useCallback((errorInfo = {}) => {
    const failureKey = errorInfo.type || 'unknown';
    if (reportedFailuresRef.current.has(failureKey)) return;
    reportedFailuresRef.current.add(failureKey);

    const {
      type = 'crash',
      message = 'PlayCanvas 3D iframe failure detected',
      details = null,
    } = errorInfo;

    const sourceApp = 'gradcap_configurator';
    const activeId = isDesktop ? 'preview-iframe' : 'preview-iframe2';

    // 1. Console log / error as requested
    console.error(`🚨 [PlayCanvas 3D Error] Iframe ${type} detected in ${sourceApp}:`, {
      type,
      message,
      sourceApp,
      iframeId: activeId,
      device: isDesktop ? 'desktop' : 'mobile',
      program,
      packageName,
      details,
      timestamp: new Date().toISOString(),
    });

    // 2. Dispatch event params to tracking API
    pushEvent(classifyFrameFailure(type), {
      load_duration_ms: Date.now() - frameStartedAt.current,
      error_type: type,
      message,
      source_app: sourceApp,
      iframe_id: activeId,
      device: isDesktop ? 'desktop' : 'mobile',
      program,
      package: getDesignContext().cap_package,
      active_menu: activeMenu,
      is_iframe_loaded: isIframeLoaded,
      is_app_ready: isAppReady,
      is_model_loaded: isModelLoaded,
      details: typeof details === 'object' && details !== null ? JSON.stringify(details) : String(details || ''),
      timestamp: new Date().toISOString(),
    }, sourceApp);
  }, [isDesktop, program, packageName, activeMenu, isIframeLoaded, isAppReady, isModelLoaded]);

  const handleIframeError = useCallback((e) => {
    if (e.target !== getActiveIframe()) return;
    reportIframeFailure({
      type: 'iframe_error',
      message: 'Iframe DOM element failed to load or crashed',
      details: e?.message || 'Iframe error event'
    });
  }, [reportIframeFailure]);

  // Watchdog timer: If iframe is not ready within 20s or models not loaded within 25s, report stuck
  useEffect(() => {
    if (configLoading || (isAppReady && isModelLoaded)) return;

    const stuckTimer = setTimeout(() => {
      if (!isAppReady || !isModelLoaded) {
        reportIframeFailure({
          type: 'stuck',
          message: `PlayCanvas 3D iframe stuck on loading after 22s (loaded: ${isIframeLoaded}, ready: ${isAppReady}, model: ${isModelLoaded})`,
          details: { isIframeLoaded, isAppReady, isModelLoaded, timeoutSeconds: 22 }
        });
      }
    }, Math.max(0, 22000 - (Date.now() - frameStartedAt.current)));

    return () => clearTimeout(stuckTimer);
  }, [configLoading, isAppReady, isModelLoaded, isIframeLoaded, reportIframeFailure]);

  const handleIframeLoad = (event) => {
    const activeFrame = getActiveIframe();
    if (event.target !== activeFrame || !activeFrame?.src?.includes('playcanv.as')) return;
    console.log("Iframe loaded");
    setIsIframeLoaded(true);

    // Cross-origin readiness comes only from messages sent by the active iframe.

  };

  // Ref to make sure we only start the loader-hide timer once
  const modelLoadTimerRef = useRef(null);

  // Listen for messages from the iframe
  useEffect(() => {
    const handleMessage = (event) => {
      if (!isTrustedFrameMessage(event, getActiveIframe())) return;
      // Check for error / crash messages from iframe
      const rawStr = typeof event.data === "string"
        ? event.data
        : (event.data ? JSON.stringify(event.data) : "");

      const lowerStr = rawStr.toLowerCase();
      if (
        lowerStr.includes("webgl context lost") ||
        lowerStr.includes("webgl: context lost") ||
        lowerStr.includes("playcanvas:crash") ||
        lowerStr.includes("playcanvas_crash") ||
        (event.data && typeof event.data === 'object' && (event.data.type === 'error' || event.data.type === 'crash' || event.data.type === 'webglcontextlost'))
      ) {
        reportIframeFailure({
          type: lowerStr.includes('webgl') ? 'webgl_context_lost' : (event.data?.type === 'error' ? 'runtime_error' : 'runtime_crash'),
          message: rawStr,
          details: event.data
        });
      }


      // A lost graphics context leaves the cap blank or with wrong colours until a refresh.
      if (lowerStr.includes('context lost') || lowerStr.includes('webglcontextlost')) setIsPreviewLost(true);

      const send = (msg) => {
        sendToActiveIframe(msg);
      };

      // Every setting of the design except the texts and photo (see sendSavedDesign).
      const sendDesign = (emblemDelay) => {
        // ===== BETRÆK =====
        send(`CoverColor:${selectedOptions.BETRÆK?.Farve || ""}`);
        send(topEdgeMessage(selectedOptions.BETRÆK?.Topkant));
        send(`Kantband:${selectedOptions.BETRÆK?.Kantbånd || ""}`);
        send(`Star:${selectedOptions.BETRÆK?.Stjerner || ""}`);
        send(`Flagband:${selectedOptions.BETRÆK?.Flagbånd || ""}`);

        // ===== EKSTRABETRÆK =====
        // The extra cover is only shown in its own step, as when changing steps.
        const showExtraCover = activeMenuRef.current === "EKSTRABETRÆK" && selectedOptions.EKSTRABETRÆK?.Tilvælg === "Yes";
        send(showExtraCover ? "Tilvælg:yes" : "Tilvælg:no");

        // ===== BRODERI =====
        send(`topEmbroidery:${selectedOptions.BRODERI?.["Top broderi"] || "Ingen"}`);

        // ===== SKYGGE =====
        const skyggeType = (selectedOptions.SKYGGE?.Type || "Shiny").toLowerCase();
        const skyggeMap = {
          mat: "Skygge:Shiny",
          shiny: "Skygge:Blank",
          blank: "Skygge:Blank",
          glimmer: "Skygge:Shimmer",
          shimmer: "Skygge:Glimmer",
        };
        send(skyggeMap[skyggeType] || "Skygge:Blank");

        // ===== UDDANNELSESBÅND (EducationalTape) =====
        const hb =
          selectedOptions.UDDANNELSESBÅND?.Huebånd?.toLowerCase() ||
          program?.toLowerCase();
        const huebandMap = {
          hhx: "Hueband:HHX",
          htx: "Hueband:HTX",
          stx: "Hueband:STX",
          hf: "Hueband:HF",
          eux: "Hueband:EUX",
          eud: "Hueband:EUD",
          sosuassistent: "Hueband:Sosuassistent",
          sosuhjælper: "Hueband:Sosuhjælper",
          frisør: "Hueband:Frisør",
          kosmetolog: "Hueband:Kosmetolog",
          pædagog: "program:pædagog",
          pau: "Hueband:PAU",
          ernæringsassistent: "Hueband:Ernæringsassistent",
          ernæringsassisten: "Hueband:Ernæringsassisten",
        };
        if (hb === 'ernæringsassistent' || hb === 'ernæringsassisten') {
          send("Hueband:Ernæringsassistent");
          send("Hueband:Ernæringsassisten");
        } else {
          send(huebandMap[hb] || "Hueband:Sort");
        }

        send(bandMaterialMessage(selectedOptions.UDDANNELSESBÅND, program));

        const hagerem = (
          selectedOptions.UDDANNELSESBÅND?.Hagerem || "shiny"
        ).toLowerCase();
        const hageremMap = {
          mat: "hagerem:mat",
          shiny: "hagerem:blank",
          blank: "hagerem:blank",
          "sort med sorteknuder": "hagerem:sort med sorteknuder",
          "guld hagerem med guld knuder":
            "hagerem:guld hagerem med guld knuder",
          "sort hagerem med guld knuder":
            "hagerem:guld hagerem med sort knuder",
          "guld hagerem med sort knuder":
            "hagerem:sort hagerem med guld knuder",
          "sølv hagerem med sølvknuder": "hagerem:sølv hagerem med sølvknuder",
          "sølv hagerem med sort knuder":
            "hagerem:sort hagerem med sølv knuder",
          "sort hagerem med sølv knuder":
            "hagerem:sølv hagerem med sort knuder",
        };
        send(hageremMap[hagerem] || "hagerem:blank");

        const brod = (
          selectedOptions.UDDANNELSESBÅND?.["Broderi farve"] || "guld"
        ).toLowerCase();
        const broderiMap = {
          hhx: "broderiForanfarve:HHX",
          htx: "broderiForanfarve:HTX",
          stx: "broderiForanfarve:STX",
          hf: "broderiForanfarve:HF",
          eux: "broderiForanfarve:EUX",
          eud: "broderiForanfarve:EUD",
          landmand: "broderiForanfarve:Landmand",
          guld: "broderiForanfarve:Guld",
          sølv: "broderiForanfarve:Sølv",
          hvid: "broderiForanfarve:Hvid",
          sort: "broderiForanfarve:Sort",
        };
        send(broderiMap[brod] || "broderiForanfarve:Guld");

        send(
          selectedOptions.UDDANNELSESBÅND?.["Knap farve"] === "Sølv"
            ? "KnapSølv"
            : "KnapGuld"
        );

        const foer = selectedOptions.FOER || {};

        // Svederem
        const svederem = (foer.Svederem || "Læder").toLowerCase();
        send(`Foer Svederem:${svederem}`);

        // Farve
        const farve = (foer.Farve || "Hvid").toLowerCase();
        send(`Foer Farve:${farve}`);

        // Sløjfe
        const slojfe = (foer.Sløjfe || "Hvid").toLowerCase();
        send(`Foer Slojfe:${slojfe}`);

        // Foer (material)
        const foerMaterial = (foer.Foer || "Polyester").toLowerCase();
        send(`Foer Foring:${foerMaterial}`);

        // Satin Type
        const satinType = foer["Satin Type"] || "";
        send(
          satinType
            ? `Foer SatinType:${satinType.toLowerCase()}`
            : `Foer SatinType:`
        );

        // Silk Type
        const silkType = foer["Silk Type"] || "";
        send(
          silkType
            ? `Foer SilkType:${silkType.toLowerCase()}`
            : `Foer SilkType:`
        );

        // ===== KOKARDE (Bows), later than the rest while the 3D cap is starting =====
        const sendEmblem = () => {
          const kokarde = selectedOptions.KOKARDE || {};

          // Color
          const colors = {
            'Royal blå': 'flowerRoyalBlue',
            'Navy blå': 'flowerNavyBlue',
            'Bordeaux': 'flowerMaroon',
            'Light blå': 'flowerSkyBlue',
            'Rød': 'flowerRed',
            'Purple': 'flowerPurple',
            'Sort': 'flowerBlack',
          };
          const colorName = kokarde["Roset farve"]?.name || kokarde.color?.name;
          if (colorName && colors[colorName]) {
            send(colors[colorName]);
          }

          // Prestige (Kokarde)
          const prestige = kokarde.Kokarde || kokarde.bowType;
          const colorMap = {
            'Signature': 'StandardEmblem',
            'Prestige': 'PrestigeEmblem',
            'Stjernetegn': 'StjernetegnEmblem',
            'Flag': 'FlagEmblem',
          };
          if (prestige && colorMap[prestige]) {
            send(colorMap[prestige]);
          }

          // Emblem
          const emblem = kokarde.Emblem || kokarde.emblem;
          const emblemMap = {
            "Guld": "rosetfarveGold",
            "Sølv": "rosetfarveSilver"
          };
          if (emblem?.value && emblemMap[emblem.value]) {
            send(emblemMap[emblem.value]);
          }

          // Type (Signature / Prestige / Stjernetegn) or country name when Kokarde mode is Flag
          const type = kokarde.Type || kokarde.selectedType;
          const flagCountry = kokarde.Flag?.name;
          if (prestige === 'Flag' && flagCountry) {
            send(flagCountry + " " + (emblem?.value || "Guld"));
          } else if (type) {
            send(type + " " + (emblem?.value || "Guld"));
          }
        };
        if (emblemDelay) setTimeout(sendEmblem, emblemDelay); else sendEmblem();
      };

      // Check for the model-loaded signal (string or object form)
      if (rawStr.includes("All Models & Assets Loaded Successfully!")) {
        // The 3D cap ignores what arrives before its parts are loaded, so send it all again.
        sendDesign(0);
        sendSavedDesign(selectedOptions, send);
        console.log("✅ Models loaded signal received — hiding loader in 2s");
        if (modelLoadTimerRef.current) clearTimeout(modelLoadTimerRef.current);
        modelLoadTimerRef.current = setTimeout(() => {
          setIsModelLoaded(true);
        }, 2000);
      }

      if (event.data === "app:ready") {
        console.log(
          "Iframe ready → Sab components ke initial messages bhej rahe hain"
        );

        setIsAppReady(true);
        setTimeout(() => setShowBlurEffect(true), 1500);

        // Hide loader after initial configuration messages have had time to apply
        if (modelLoadTimerRef.current) clearTimeout(modelLoadTimerRef.current);
        modelLoadTimerRef.current = setTimeout(() => {
          setIsModelLoaded(true);
        }, 3500);

        // Program bhejo
        if (program) {
          sendProgramToIframe();
        }

        sendDesign(1000);

        ////////////zeeeeeeeeeee///////////////////
        // ===== Default Page =====
        send("Page : 1");
      }

      ////////////zeeeeeeeeeee///////////////////

    };



    window.addEventListener("message", handleMessage);

    return () => window.removeEventListener("message", handleMessage);
  }, [program, selectedOptions]);

  // Add this useEffect to debug
  useEffect(() => {
    console.log("Program changed:", program);
    console.log("Iframe loaded status:", isIframeLoaded);
    console.log("App ready status:", isAppReady);
  }, [program, isIframeLoaded, isAppReady]);

  useEffect(() => {
    if (configLoading) return;
    frameStartedAt.current = Date.now();
    reportedFailuresRef.current.clear();
    setIsIframeLoaded(false);
    setIsAppReady(false);
    setIsModelLoaded(false);
    if (isDesktop) {
      const iframe_desktop = document.getElementById("preview-iframe");
      if (iframe_desktop && (!iframe_desktop.src || !iframe_desktop.src.includes('playcanv.as'))) {
        ////////Life Student Life////////
        iframe_desktop.src = "https://playcanv.as/e/p/to6gFrqQ/";

      }
    } else {
      const iframe_mobile = document.getElementById("preview-iframe2");
      if (iframe_mobile && (!iframe_mobile.src || !iframe_mobile.src.includes('playcanv.as'))) {
        ////////Life Student Life////////
        iframe_mobile.src = "https://playcanv.as/e/p/9y9yBbyR/";
        // iframe_mobile.src = "https://playcanv.as/e/p/d0c53ca1/";
      }
    }
  }, [configLoading, isDesktop]);

  if (configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f7]">
        <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (dynamicConfig?.programsVisibility && program && dynamicConfig.programsVisibility[program.toUpperCase()] === false) {
    return (
      <div className="min-h-screen bg-[#f7f7f7] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white rounded-[28px] shadow-[0_4px_40px_rgba(0,0,0,0.10)] border border-[#aeaeae] p-8 text-center animate-in zoom-in-95 duration-500">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Program Disabled</h2>
          <p className="text-slate-500 mt-2 text-sm font-medium">
            The requested program is currently not available for configuration.
          </p>
        </div>
      </div>
    );
  }

  const goToStep = (item, index) => {
    console.log("Sending message to iframe:", `Page : ${index + 1}`);
    sendToActiveIframe(`Page : ${index + 1}`);
    const isExtraCover = item.name === "EKSTRABETRÆK";
    const isExtraCoverYes = selectedOptions.EKSTRABETRÆK?.Tilvælg?.toLowerCase() === "yes";
    const tilvalgMessage = (isExtraCover && isExtraCoverYes) ? "Tilvælg:yes" : "Tilvælg:no";
    console.log("Sending message to iframe:", tilvalgMessage);
    sendToActiveIframe(tilvalgMessage);
    console.log("Sending menu selection message to iframe:", item.name);
    sendToActiveIframe(item.name);
    sendToActiveIframe(`${item.name} camera`);
    sendToActiveIframe(getInnerImagePostMessage(selectedOptions));

    if (errors && Object.keys(errors).length > 0) {
      return;
    }
    setActiveMenu(item.name);

    if (item.name !== "EKSTRABETRÆK") {
      sendToActiveIframe(`CoverColor:${selectedOptions.BETRÆK.Farve}`);
      sendToActiveIframe(topEdgeMessage(selectedOptions.BETRÆK.Topkant));
      sendToActiveIframe(`Kantband:${selectedOptions.BETRÆK.Kantbånd}`);
      sendToActiveIframe(`Star:${selectedOptions.BETRÆK.Stjerner}`);
      sendToActiveIframe(`Flagband:${selectedOptions.BETRÆK.Flagbånd}`);
    }
  };

  return (
    <div className="sl-app h-[100dvh] bg-[#f7f7f7] overflow-hidden">
      {isDesktop ? (
        /* Desktop Layout */
        <div className="flex flex-col h-full">
          {/* Top header */}
          <header className="relative flex-shrink-0 h-[72px] bg-white flex items-center justify-between px-8 border-b border-black/5">
            <nav
              ref={headerNavRef}
              className="flex items-center gap-4 overflow-x-auto no-scrollbar max-w-[calc(50%-90px)] pr-6 [mask-image:linear-gradient(to_right,#000_90%,transparent)]"
            >
              {menuItems.filter(item => visibilityConfig?.[item.name] !== false).map((item, index) => {
                const isActive = activeMenu === item.name;
                const isDone = visitedSteps.has(item.name);
                return (
                  <button
                    key={item.name}
                    type="button"
                    data-active={isActive}
                    onClick={() => goToStep(item, index)}
                    className={`flex-shrink-0 flex items-center gap-1.5 py-1 text-[12px] font-bold uppercase tracking-tight whitespace-nowrap border-b-2 transition-colors ${isActive ? "text-[#073f41] border-[#16777b]" : "text-[#0a172c] border-transparent hover:text-[#16777b]"}`}
                  >
                    {isDone && (
                      <span className="w-4 h-4 rounded-full bg-[#073f41] text-white flex items-center justify-center flex-shrink-0">
                        <Check className="w-2.5 h-2.5" strokeWidth={4} />
                      </span>
                    )}
                    {item.name}
                  </button>
                );
              })}
            </nav>
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"><LogoMark height={44} /></div>
            <div className="flex items-center gap-3.5 max-w-[calc(50%-80px)]">
              {matchingInstallmentPlan && (
                <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e6f3f3] border border-[#99cdcf] text-[11px] whitespace-nowrap">
                  <span className="font-bold text-[#073f41] flex items-center gap-1">
                    <span>⚡</span> Betal i 3 rater
                  </span>
                  <span className="text-[#99cdcf]">·</span>
                  <span className="font-semibold text-[#16777b]">
                    I dag: {matchingInstallmentPlan.downPaymentAmount} kr.
                  </span>
                </div>
              )}
              <div className="text-right leading-tight shrink-0">
                <div className="text-[17px] font-bold text-[#0a172c] flex items-baseline justify-end gap-1.5 whitespace-nowrap">
                  <span>{calculateTotalPrice().toFixed(2)} DKK</span>
                  {packageName === 'premium' && <span className="text-xs font-semibold text-[#16777b]">(Inklusive)</span>}
                </div>
                <div className="text-[11px] font-medium text-[#647080] whitespace-nowrap">
                  +{getDeliveryFee().toFixed(2)} DKK
                </div>
              </div>
              <button
                onClick={collectSelectedOptions}
                disabled={!sizeFlag}
                className={`shrink-0 px-5 py-2.5 rounded-[14px] border text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-all
                ${sizeFlag
                    ? "bg-gradient-to-b from-[#198387] to-[#053638] border-[#aeaeae] text-white shadow-[0_3px_14px_rgba(0,0,0,0.14)] hover:brightness-110"
                    : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                  }`}
              >
                Godkend og Betal
              </button>
            </div>
          </header>

          <div className="flex flex-1 min-h-0 gap-3 p-3">
          {/* Sidebar */}
          <aside className="w-[92px] flex-shrink-0 bg-white rounded-[28px] border border-black/[0.35] overflow-y-auto no-scrollbar">
            <div className="py-3 px-2">
              <nav className="flex flex-col items-center gap-3">
                {menuItems.filter(item => visibilityConfig?.[item.name] !== false).map((item, index) => (
                  <button
                    key={index}
                    onClick={() => goToStep(item, index)}
                    title={item.name}
                    className={`relative w-[72px] h-[64px] flex items-center justify-center rounded-[20px] border transition-all duration-200 group ${activeMenu === item.name
                      ? "bg-[#053638]/25 border-[#053638]/50"
                      : "border-transparent hover:bg-slate-50"
                      }`}
                  >
                    <img
                      src={item.icon}
                      alt={item.name}
                      className="w-12 h-12 object-contain transition-transform duration-200 group-hover:scale-105"
                    />
                    {visitedSteps.has(item.name) && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#073f41] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" strokeWidth={4} />
                      </span>
                    )}
                  </button>
                ))}
              </nav>

            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 flex gap-3 min-w-0 overflow-hidden">
            {/* Configuration Panel */}
            {/* jjjjjjjjjjjj */}
            <div className="w-[40%] max-w-[620px] min-w-[420px] bg-white rounded-[28px] border border-black/[0.35] flex flex-col h-full overflow-hidden" id="desktop-config-panel">
              {/* jjjjjjjjjjjj */}
              <div ref={desktopScrollRef} data-config-scroll="true" className="px-8 pb-12 pt-6 space-y-8 flex-1 min-h-0 overflow-y-auto overscroll-y-contain">
                {isDesktop && activeMenu === "KOKARDE" && (
                  <Bows
                    selectedOptions={selectedOptions.KOKARDE}
                    onOptionChange={(key, value) =>
                      handleOptionChange("KOKARDE", key, value)
                    }
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    changeCurrentEmblem={setGlobalEmblem}
                  />
                )}
                {isDesktop && activeMenu === "UDDANNELSESBÅND" && (
                  <EducationalTape
                    selectedOptions={selectedOptions.UDDANNELSESBÅND}
                    onOptionChange={(key, value) =>
                      handleOptionChange("UDDANNELSESBÅND", key, value)
                    }
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    currentEmblem={globalEmblem}
                  />
                )}
                {isDesktop && activeMenu === "BRODERI" && (
                  <Embroidery
                    selectedOptions={selectedOptions.BRODERI}
                    onOptionChange={(key, value) =>
                      handleOptionChange("BRODERI", key, value)
                    }
                    program={program} visibilityConfig={visibilityConfig}
                    pakke={packageName}
                    currentEmblem={globalEmblem}
                  />
                )}
                {isDesktop && activeMenu === "BETRÆK" && (
                  <Cover
                    selectedOptions={selectedOptions.BETRÆK}
                    onOptionChange={(key, value) =>
                      handleOptionChange("BETRÆK", key, value)
                    }
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    currentEmblem={globalEmblem}
                  />
                )}
                {isDesktop && activeMenu === "SKYGGE" && (
                  <Shade
                    selectedOptions={selectedOptions.SKYGGE}
                    onOptionChange={(key, value) =>
                      handleOptionChange("SKYGGE", key, value)
                    }
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                  />
                )}
                {isDesktop && activeMenu === "FOER" && (
                  <Foer
                    selectedOptions={selectedOptions.FOER}
                    onOptionChange={(key, value) =>
                      handleOptionChange("FOER", key, value)
                    }
                    currentEmblem={globalEmblem}
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                  />
                )}
                {isDesktop && activeMenu === "EKSTRABETRÆK" && (
                  <ExtraCover
                    selectedOptions={selectedOptions.EKSTRABETRÆK}
                    onOptionChange={(key, value) =>
                      handleOptionChange("EKSTRABETRÆK", key, value)
                    }
                    currentEmblem={globalEmblem}
                    program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    priceReset={setExtraCoverReset}
                  />
                )}
                {isDesktop && activeMenu === "TILBEHØR" && (
                  <Accessories
                    selectedOptions={selectedOptions}
                    onOptionChange={handleOptionChange}
                    errors={errors}
                    setErrors={setErrors}
                    pakke={packageName}
                    visibilityConfig={visibilityConfig}
                    programFlags={getProgramFlags()}
                  />
                )}
                {isDesktop && activeMenu === "STØRRELSE" && (
                  <Size
                    selectedOptions={selectedOptions.STØRRELSE}
                    onOptionChange={(key, value) =>
                      handleOptionChange("STØRRELSE", key, value)
                    }
                    size={setSizeFlag}
                    visibilityConfig={visibilityConfig}
                  />
                )}
              </div>

            </div>

            {/* Preview Panel */}
            <div className="flex-1 relative bg-[#f7f7f7] rounded-[28px] overflow-hidden min-w-0">
              {/* Iframe Preview Area */}
              <div className="absolute inset-0 w-full h-full overflow-hidden">
                <iframe
                  id="preview-iframe"
                  src="about:blank"
                  className="w-full h-full"
                  frameBorder="0"
                  title="3D Student Card Preview"
                  onLoad={handleIframeLoad}
                  onError={handleIframeError}
                />

                {/* Model Loading Overlay - Desktop */}
                {!isModelLoaded && (
                  <div style={{
                    position: "absolute",
                    inset: 0,
                    background: showBlurEffect ? "rgba(247, 247, 247, 0.5)" : "#f7f7f7",
                    backdropFilter: showBlurEffect ? "blur(8px)" : "none",
                    WebkitBackdropFilter: showBlurEffect ? "blur(8px)" : "none",
                    transition: "all 0.5s ease",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 30,
                    gap: 36,
                  }}>

                    {/* Large Student Life Logo — no circle */}
                    <img
                      src={LOGO}
                      alt="Student Life"
                      style={{
                        height: 160,
                        objectFit: "contain",
                        userSelect: "none",
                        filter: "brightness(0)",
                      }}
                    />

                    {/* Premium shimmer loader bar */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, marginTop: -30 }}>
                      <div style={{
                        width: 200,
                        height: 2,
                        borderRadius: 99,
                        background: "#cbd5e1",
                        overflow: "hidden",
                        position: "relative",
                      }}>
                        <div style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          height: "100%",
                          width: "45%",
                          borderRadius: 99,
                          background: "linear-gradient(90deg, transparent, #475569, #0f172a, #475569, transparent)",
                          animation: "sl-shimmer 1.8s ease-in-out infinite",
                        }} />
                      </div>

                      <p style={{
                        margin: 0,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#0f172a",
                        letterSpacing: "0.18em",
                        textTransform: "uppercase",
                        fontFamily: "'Inter', 'Segoe UI', sans-serif",
                      }}>{showBlurEffect ? "Indlæser standardkonfiguration…" : "Indlæser din model…"}</p>
                    </div>

                    <style>{`
                      @keyframes sl-float {
                        0%, 100% { transform: translateY(0px); opacity: 1; }
                        50% { transform: translateY(-8px); opacity: 0.92; }
                      }
                      @keyframes sl-shimmer {
                        0% { left: -50%; }
                        100% { left: 110%; }
                      }
                    `}</style>
                  </div>
                )}

              </div>
            </div>
          </div>
          </div>
        </div>
      ) : (
        /* Mobile Layout */
        <div className="flex flex-col h-full overflow-hidden">
          {/* Main content area that will scroll */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Preview section - Responsive height for iPhone & Android viewports */}
            <div className="relative h-[clamp(210px,35dvh,300px)] flex-shrink-0">
              <div className="bg-[#f7f7f7] h-full">
                <div className="absolute top-0 left-0 right-0 z-40 h-12 flex items-center justify-center px-4 bg-white border-b border-black/5 pointer-events-none">
                  <div className="pointer-events-auto">
                    <LogoMark height={28} />
                  </div>
                </div>

                <div className="h-full overflow-hidden relative pt-12 z-10" style={{ touchAction: 'pan-x pan-y', WebkitOverflowScrolling: 'touch' }}>
                  <iframe
                    id="preview-iframe2"
                    src=""
                    className="w-full h-full"
                    frameBorder="0"
                    title="3D Student Card Preview"
                    onLoad={handleIframeLoad}
                    onError={handleIframeError}
                    style={{ touchAction: 'pan-x pan-y' }}
                  />

                  {/* Model Loading Overlay - Mobile */}
                  {!isModelLoaded && (
                    <div style={{
                      position: "absolute",
                      top: 48,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      paddingBottom: 16,
                      background: showBlurEffect ? "rgba(247, 247, 247, 0.5)" : "#f7f7f7",
                      backdropFilter: showBlurEffect ? "blur(8px)" : "none",
                      WebkitBackdropFilter: showBlurEffect ? "blur(8px)" : "none",
                      transition: "all 0.5s ease",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 10,
                      gap: 24,
                    }}>

                      {/* Large Student Life Logo — no circle */}
                      <img
                        src={LOGO}
                        alt="Student Life"
                        style={{
                          height: 90,
                          objectFit: "contain",
                          userSelect: "none",
                          filter: "brightness(0)",
                        }}
                      />

                      {/* Shimmer bar */}
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginTop: -20 }}>
                        <div style={{
                          width: 140,
                          height: 2,
                          borderRadius: 99,
                          background: "#cbd5e1",
                          overflow: "hidden",
                          position: "relative",
                        }}>
                          <div style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            height: "100%",
                            width: "45%",
                            borderRadius: 99,
                            background: "linear-gradient(90deg, transparent, #475569, #0f172a, #475569, transparent)",
                            animation: "sl-shimmer 1.8s ease-in-out infinite",
                          }} />
                        </div>
                        <p style={{
                          margin: 0,
                          fontSize: 10,
                          fontWeight: 600,
                          color: "#0f172a",
                          letterSpacing: "0.15em",
                          textTransform: "uppercase",
                          fontFamily: "'Inter', 'Segoe UI', sans-serif",
                        }}>{showBlurEffect ? "Indlæser standardkonfiguration…" : "Indlæser…"}</p>
                      </div>

                      <style>{`
                        @keyframes sl-float {
                          0%, 100% { transform: translateY(0px); opacity: 1; }
                          50% { transform: translateY(-8px); opacity: 0.92; }
                        }
                        @keyframes sl-shimmer {
                          0% { left: -50%; }
                          100% { left: 110%; }
                        }
                      `}</style>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Category Navigation (Matches User Image) */}
            <div className="bg-white rounded-t-[24px] border border-black/[0.2] shadow-[0_-4px_30px_rgba(0,0,0,0.08)] flex-shrink-0 z-20 -mt-4 relative">
              <div
                className="flex overflow-x-auto no-scrollbar pt-3 pb-1 px-4"
                style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x' }}
              >
                <div className="flex items-end space-x-3">
                  {menuItems.filter(item => visibilityConfig?.[item.name] !== false).map((item, index) => {
                    const isActive = activeMenu === item.name;
                    return (
                      <button
                        key={index}
                        onClick={() => {
                          sendToActiveIframe(`Page : ${index + 1}`);
                          const isExtraCover = item.name === "EKSTRABETRÆK";
                          const isExtraCoverYes = selectedOptions.EKSTRABETRÆK?.Tilvælg?.toLowerCase() === "yes";
                          const tilvalgMessage = (isExtraCover && isExtraCoverYes) ? "Tilvælg:yes" : "Tilvælg:no";
                          sendToActiveIframe(tilvalgMessage);
                          sendToActiveIframe(item.name);
                          sendToActiveIframe(`${item.name} camera`);
                          sendToActiveIframe(getInnerImagePostMessage(selectedOptions));
                          setActiveMenu(item.name);
                        }}
                        className="flex-shrink-0 flex flex-col items-center relative pb-3"
                      >
                        <div className={`w-14 h-14 rounded-[18px] border transition-all duration-300 flex items-center justify-center ${isActive ? "border-[#053638]/50 bg-[#053638]/25" : "border-transparent bg-transparent"
                          }`}>
                          <img
                            src={item.icon}
                            alt={item.name}
                            className="w-9 h-9 object-contain"
                          />
                        </div>
                        {visitedSteps.has(item.name) && (
                          <span className="absolute top-0 right-0 w-4 h-4 rounded-full bg-[#073f41] text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" strokeWidth={4} />
                          </span>
                        )}
                        {isActive && (
                          <div className="absolute bottom-0 left-2 right-2 h-[3px] bg-[#16777b] rounded-full transition-all duration-300"></div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* jjjjjjjjjjjj */}
            <div
              ref={mobileScrollRef}
              data-config-scroll="true"
              className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain bg-white"
              id="mobile-config-panel"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              {/* jjjjjjjjjjjj */}
              {isConfigOpen && (
                <div className="p-4 pb-10 space-y-6">
                  {/* Keep all components mounted but conditionally show based on activeMenu */}
                  {!isDesktop && activeMenu === "KOKARDE" && (
                    <Bows
                      selectedOptions={selectedOptions.KOKARDE}
                      onOptionChange={(key, value) =>
                        handleOptionChange("KOKARDE", key, value)
                      }
                      program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                      changeCurrentEmblem={setGlobalEmblem}
                    />
                  )}
                  {!isDesktop && activeMenu === "UDDANNELSESBÅND" && (
                    <EducationalTape
                      selectedOptions={selectedOptions.UDDANNELSESBÅND}
                      onOptionChange={(key, value) =>
                        handleOptionChange("UDDANNELSESBÅND", key, value)
                      }
                      program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                      currentEmblem={globalEmblem}
                    />
                  )}
                  {!isDesktop && activeMenu === "BRODERI" && (
                    <Embroidery
                      selectedOptions={selectedOptions.BRODERI}
                      onOptionChange={(key, value) =>
                        handleOptionChange("BRODERI", key, value)
                      }
                      program={program} visibilityConfig={visibilityConfig}
                      pakke={packageName}
                      currentEmblem={globalEmblem}
                    />
                  )}
                  {!isDesktop && activeMenu === "BETRÆK" && (
                    <Cover
                      selectedOptions={selectedOptions.BETRÆK}
                      onOptionChange={(key, value) =>
                        handleOptionChange("BETRÆK", key, value)
                      }
                      program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                      currentEmblem={globalEmblem}
                    />
                  )}
                  {!isDesktop && activeMenu === "SKYGGE" && (
                    <Shade
                      selectedOptions={selectedOptions.SKYGGE}
                      onOptionChange={(key, value) =>
                        handleOptionChange("SKYGGE", key, value)
                      }
                      program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    />
                  )}
                  {!isDesktop && activeMenu === "FOER" && (
                    <Foer
                      selectedOptions={selectedOptions.FOER}
                      onOptionChange={(key, value) =>
                        handleOptionChange("FOER", key, value)
                      }
                      currentEmblem={globalEmblem}
                      program={program} visibilityConfig={visibilityConfig} pakke={packageName}
                    />
                  )}
                  {!isDesktop && activeMenu === "EKSTRABETRÆK" && (
                    <ExtraCover
                      selectedOptions={selectedOptions.EKSTRABETRÆK}
                      onOptionChange={(key, value) =>
                        handleOptionChange("EKSTRABETRÆK", key, value)
                      }
                      currentEmblem={globalEmblem}
                      program={program} visibilityConfig={visibilityConfig}
                      priceReset={setExtraCoverReset}
                      pakke={packageName}
                    />
                  )}
                  {!isDesktop && activeMenu === "TILBEHØR" && (
                    <Accessories
                      selectedOptions={selectedOptions}
                      onOptionChange={handleOptionChange}
                      errors={errors}
                      setErrors={setErrors}
                      pakke={packageName}
                      visibilityConfig={visibilityConfig}
                      programFlags={getProgramFlags()}
                    />
                  )}
                  {!isDesktop && activeMenu === "STØRRELSE" && (
                    <Size
                      selectedOptions={selectedOptions.STØRRELSE}
                      onOptionChange={(key, value) =>
                        handleOptionChange("STØRRELSE", key, value)
                      }
                      size={setSizeFlag}
                      visibilityConfig={visibilityConfig} pakke={packageName}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Sidebar - Now inside the scrollable area but above footer */}
          </div>

          {/* Fixed Footer - Always visible at bottom (iPhone safe-area aware) */}
          <div
            className="bg-white border-t border-[#aeaeae] px-4 pt-3 flex-shrink-0 shadow-[0_-4px_30px_rgba(0,0,0,0.06)]"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
          >
            {matchingInstallmentPlan && (
              <div className="mb-2.5 px-3 py-1.5 bg-[#e6f3f3] border border-[#99cdcf] rounded-xl flex items-center justify-between text-xs">
                <span className="font-bold text-[#073f41] flex items-center gap-1">
                  <span className="text-sm">⚡</span> Betal i 3 rater
                </span>
                <span className="font-semibold text-[#16777b]">
                  I dag: {matchingInstallmentPlan.downPaymentAmount} kr.
                </span>
              </div>
            )}
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-bold text-[#0a172c]">
                Samlet pris
              </span>
              <div className="text-right">
                <div className="text-xl font-bold text-[#0a172c] flex items-center justify-end">
                  {calculateTotalPrice().toFixed(2)} DKK
                  {packageName === 'premium' && <span className="text-sm text-[#16777b] ml-1">(Inklusive)</span>}
                </div>
                <div className="text-xs text-[#647080]">

                  Servicegebyr på {getDeliveryFee()},00 kr. inkl.

                </div>
              </div>
            </div>
            <button
              onClick={collectSelectedOptions}
              disabled={!sizeFlag}
              className={`w-full py-3.5 rounded-[18px] border border-[#aeaeae] font-bold uppercase tracking-wide transition-all duration-200 shadow-md ${sizeFlag
                ? "bg-gradient-to-b from-[#198387] to-[#053638] text-white hover:brightness-110"
                : "bg-gray-200 text-gray-500 cursor-not-allowed"
                }`}
            >
              Godkend og Betal
            </button>
          </div>
        </div>
      )}
      <QuoteModal
        isOpen={isQuoteModalOpen}
        onClose={() => setIsQuoteModalOpen(false)}
        selectedOptions={selectedOptions}
        price={calculateTotalPrice().toFixed(2)}
        packageName={packageName}
        program={program} visibilityConfig={visibilityConfig} pakke={packageName}
        installmentPlan={matchingInstallmentPlan}
      />
      {(isIdle || isPreviewLost) && !isQuoteModalOpen && (
        <RefreshNotice title={isIdle ? "Din session er sat på pause" : "3D-visningen er gået i stå"}>
          {isIdle && "Du har været væk i mere end 5 minutter. "}
          Opdater siden for at fortsætte med din hue.
          {designSavedRef.current === "full" && " Dine valg er gemt."}
          {designSavedRef.current === "without-photos" && " Dine valg er gemt, men dine billeder skal uploades igen."}
        </RefreshNotice>
      )}
    </div >
  );
};

export default StudentDashboard;
