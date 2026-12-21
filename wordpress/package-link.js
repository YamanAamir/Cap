// document.addEventListener("DOMContentLoaded", function () {
//     // Get selected program from query string
//     const params = new URLSearchParams(window.location.search);
//     const program = params.get("program");
	
	
	
	
	
	
	
	
	
// 	// Change prices based on program
// // if (program === "eud") {

// //     // Change all prices that are 1674,00 to 1070,00
// //     document.querySelectorAll("*").forEach(function(el) {
// //         if (el.children.length === 0 && el.textContent.trim() === "1674,00") {
// //             el.textContent = "1074,00";
// //         }
// //     });

// // }
	
	
// 	// Change Luksus prices for selected programs
// if (
//     program === "eud" ||
//     program === "eux" ||
//     program === "sosuassistent" ||
//     program === "sosuhjælper" || program === "sosuhjaelper" ||
//     program === "frisoer" ||program ===  "frisør" ||
//     program === "kosmetolog" ||
//     program === "pau" ||
//     program === "ernaeringsassistent" || program === "ernæringsassisten" ||
//     program === "paedagog" || program === "pædagog"
// ) {

//     document.querySelectorAll("*").forEach(function(el) {
//         if (el.children.length === 0 && el.textContent.trim() === "1595,00") {
// //             el.textContent = "995,00";
//             el.textContent = "1595,00";
//         }
//     });

// }
	
	
	
	
	
	
	
	
	
    
//     // If NO program found → open the popup
//     if (!program) {
//         const popup = document.getElementById("program-popup");
//         if (popup) {
// //             popup.style.display = "flex";
//         }
//         return; // Stop here (no need to load button links or show galleries)
//     }
    
//     // Map programs to their respective gallery classes
//     const programGalleryMap = {
//         'stx': 'product-stx',
//         'htx': 'product-htx',
//         'hhx': 'product-hhx',
// 		'hf': 'product-hf',
//         'eux': 'product-eux',
//         'eud': 'product-eud',
//         // All other programs use 'product-other'
//         'sosuassistent': 'product-other',
//         'sosuhjaelper': 'product-other',
//         'frisoer': 'product-other',
//         'kosmetolog': 'product-other',
//         'paedagog': 'product-other',
//         'pau': 'product-other',
//         'ernaeringsassistent': 'product-other'
//     };
    
//     // Get the gallery class for the selected program
//     const galleryClass = programGalleryMap[program] || 'product-other';
    
//     // Hide all product galleries first
//     const allGalleries = [
//         'product-stx',
//         'product-htx',
//         'product-hhx',
// 		'product-hf',
//         'product-eux',
//         'product-eud',
//         'product-other'
//     ];
    
//     allGalleries.forEach(className => {
//         const galleries = document.querySelectorAll('.' + className);
//         galleries.forEach(gallery => {
//             gallery.style.display = 'none';
//         });
//     });
    
//     // Show only the selected program's gallery
//     const selectedGalleries = document.querySelectorAll('.' + galleryClass);
//     selectedGalleries.forEach(gallery => {
//         gallery.style.display = 'block'; // or 'flex' or 'grid' depending on your layout
//     });
    
//     // Update all package button links
//     document.querySelectorAll('.package-buttons').forEach(group => {
//         const standard = group.querySelector('.btn-standard');
//         const premium = group.querySelector('.btn-premium');
//         const luksus = group.querySelector('.btn-luksus');
// //         https://studenterhue.studentlife.dk/studentlife/?package=standard&program=
// 		//https://elipsestudio.com/studentlife/?package=standard&program=old
//         if (standard)
//             standard.href = "https://studenterhue.studentlife.dk/studentlife/?package=standard&program=" + program + "&ref=homepage&utm_source=studentlife_main";
// 			standard.classList.add("start-configurator-btn");
// 			standard.dataset.configurator = "gradcap";
//         if (premium)
//             premium.href = "https://studenterhue.studentlife.dk/studentlife/?package=premium&program=" + program + "&ref=homepage&utm_source=studentlife_main";
// 			premium.classList.add("start-configurator-btn");
// 			premium.dataset.configurator = "gradcap";
//         if (luksus)
//             luksus.href = "https://studenterhue.studentlife.dk/studentlife/?package=luksus&program=" + program + "&ref=homepage&utm_source=studentlife_main";
// 			luksus.classList.add("start-configurator-btn");
// 			luksus.dataset.configurator = "gradcap";
		
//     });
// });


document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // GET SELECTED PROGRAM FROM QUERY STRING
    // =========================================

    const params =
        new URLSearchParams(
            window.location.search
        );

    const program =
        params.get("program");


    const normalizedProgram =
        (program || "")
            .toLowerCase()
            .trim();



    // =====================================================
    // PROGRAM BASED CARD VISIBILITY
    // =====================================================


    // =========================================
    // PREMIUM
    //
    // SHOW ONLY:
    // STX, HHX, HTX, HF
    // =========================================

   const premiumAllowedPrograms = [
  "stx",
  "htx",
  "hhx",
  "hf",
  "eux",
  "eud",
  "stu",
  "sosuassistent",
  "sosuhjælper", "sosuhjaelper",
  "frisør", "frisoer",
  "kosmetolog",
  "pædagog", "paedagog",
  "pau",
  "ernæringsassistent", "ernaeringsassistent",
  "landmand"
];



    // =========================================
    // EMBROIDERY / BASIC
    //
    // FULL PAYMENT SHOW ONLY:
    // STX, HHX, HTX, HF, EUD, EUX
    //
    // INSTALLMENT:
    // ALWAYS HIDDEN
    // =========================================

    const embroideryAllowedPrograms = [
        "stx",
        "hhx",
        "htx",
        "hf",
        "eud",
        "eux"
    ];



    // =====================================================
    // GET PRICING SECTION
    // =====================================================

    function getPricingSection() {

        return document.querySelector(
            ".student-pricing"
        );

    }



    // =====================================================
    // CHECK INSTALLMENT MODE
    // =====================================================

    function isInstallmentMode() {

        const pricingSection =
            getPricingSection();


        if (!pricingSection) {

            return false;

        }


        return (

            pricingSection
                .classList
                .contains(
                    "is-installment"
                )

            ||

            pricingSection
                .dataset
                .paymentMode ===
                "installment"

        );

    }



    // =====================================================
    // PREMIUM VISIBILITY
    // =====================================================

    function applyPremiumVisibility() {

        const premiumCards =
            document.querySelectorAll(
                ".plan-premium"
            );


        const installmentActive =
            isInstallmentMode();


        premiumCards.forEach(
            function (card) {

                // =====================================
                // PROGRAM NOT ALLOWED
                // ALWAYS HIDE
                // =====================================

                if (
                    !premiumAllowedPrograms.includes(
                        normalizedProgram
                    )
                ) {

                    card.style.setProperty(
                        "display",
                        "none",
                        "important"
                    );

                    return;

                }


                // =====================================
                // INSTALLMENT API SAYS UNAVAILABLE
                // KEEP HIDDEN
                // =====================================

                if (
                    installmentActive &&
                    card.classList.contains(
                        "installment-unavailable"
                    )
                ) {

                    card.style.setProperty(
                        "display",
                        "none",
                        "important"
                    );

                    return;

                }


                // =====================================
                // ALLOWED PROGRAM
                // SHOW PREMIUM
                // =====================================

                card.style.setProperty(
                    "display",
                    "block",
                    "important"
                );

            }
        );

    }



    // =====================================================
    // EMBROIDERY VISIBILITY
    // =====================================================

    function applyEmbroideryVisibility() {

        const embroideryCards =
            document.querySelectorAll(
                ".plan-embroidery"
            );


        const installmentActive =
            isInstallmentMode();


        embroideryCards.forEach(
            function (card) {


                // =====================================
                // INSTALLMENT MODE
                //
                // ALWAYS HIDE EMBROIDERY
                // =====================================

                if (installmentActive) {

                    card.style.setProperty(
                        "display",
                        "none",
                        "important"
                    );

                    return;

                }


                // =====================================
                // FULL PAYMENT
                //
                // ALLOWED PROGRAM
                // =====================================

                if (
                    embroideryAllowedPrograms.includes(
                        normalizedProgram
                    )
                ) {

                    card.style.setProperty(
                        "display",
                        "block",
                        "important"
                    );

                }

                else {

                    // =================================
                    // PROGRAM NOT ALLOWED
                    // =================================

                    card.style.setProperty(
                        "display",
                        "none",
                        "important"
                    );

                }

            }
        );

    }



    // =====================================================
    // APPLY ALL CARD VISIBILITY RULES
    // =====================================================

    function applyProgramCardVisibility() {

        applyPremiumVisibility();

        applyEmbroideryVisibility();

    }



    // =========================================
    // INITIAL VISIBILITY
    // =========================================

    applyProgramCardVisibility();



    // =========================================
    // ELEMENTOR SAFETY RE-CHECKS
    // =========================================

    setTimeout(
        applyProgramCardVisibility,
        100
    );


    setTimeout(
        applyProgramCardVisibility,
        250
    );


    setTimeout(
        applyProgramCardVisibility,
        500
    );


    setTimeout(
        applyProgramCardVisibility,
        1000
    );



    // =========================================================
    // DYNAMIC PRICING (basePrices se aata hay API se)
    //
    // Yeh block us purane static "1595,00" wale block ki jagah
    // le raha hay. Baqi sab kuch (visibility, gallery, links,
    // etc.) bilkul waisa hi hay, kuch nahi chheda gaya.
    // =========================================================


    // =========================================
    // STATIC DEFAULT PRICES (jo abhi Elementor me
    // hardcoded hain - STX/base ke defaults)
    //
    // Yehi wo values hain jo humein textContent
    // match karke replace karni hain.
    // =========================================

    const staticDefaultPrices = {
        "179,00": "basichue",
        "449,00": "standard",
        "1595,00": "luksus",
        "2450,00": "premium"
    };


    // =========================================
    // NORMALIZED PROGRAM (URL, ascii/lowercase)
    // -> ACTUAL basePrices KEY (API response me
    // jaisa likha hay - case aur æøå ke saath)
    //
    // normalizedProgram already upar bana hua hay
    // (lowercase, ascii). API me keys kabhi
    // uppercase hain (STX, EUD) kabhi lowercase
    // Danish chars ke saath (frisør, sosuhjælper).
    // Isliye direct match nahi hoga - mapping
    // zaroori hay.
    // =========================================

    const programToBasePricesKey = {
        "stx": "STX",
        "hhx": "HHX",
        "htx": "HTX",
        "hf": "HF",
        "eud": "EUD",
        "eux": "EUX",
        "sosuassistent": "sosuassistent",
        "sosuhjaelper": "sosuhjælper",
        "sosuhjælper": "sosuhjælper",
        "frisoer": "frisør",
        "frisør": "frisør",
        "kosmetolog": "kosmetolog",
        "pau": "pau",
        "ernaeringsassistent": "ernæringsassisten",
        "ernæringsassisten": "ernæringsassisten",
        "paedagog": "pædagog",
        "pædagog": "pædagog",
        "stu": "STU",
        "landmand": "Landmand"
    };


    // =========================================
    // FORMAT NUMBER -> "1234,00" STYLE STRING
    // (Danish/DKK style: comma decimal)
    // =========================================

    function formatPriceValue(num) {

        return (
            Number(num)
                .toString()
            + ",00"
        );

    }


    // =========================================
    // FETCH basePrices FROM LIVE API
    // (sirf basePrices use kar rahe hain response se,
    // baqi keys - programsVisibility, expressDelivery,
    // deliveryCharges, priceConfig - ignore)
    // =========================================

    let cachedBasePrices = null;
    let basePricesFetchPromise = null;

    function fetchBasePrices() {

        if (cachedBasePrices) {

            return Promise.resolve(cachedBasePrices);

        }

        if (basePricesFetchPromise) {

            return basePricesFetchPromise;

        }

        basePricesFetchPromise = fetch(
            "https://capliveapi.studentlife.dk/api/admin/settings/configurator/base-prices"
        )
            .then(function (res) {

                if (!res.ok) {

                    throw new Error(
                        "Configurator API failed: " + res.status
                    );

                }

                return res.json();

            })
            .then(function (data) {

                cachedBasePrices =
                    (data && data.basePrices) || {};

                return cachedBasePrices;

            })
            .catch(function (err) {

                console.error(
                    "Dynamic pricing: could not fetch basePrices",
                    err
                );

                // Fail-safe: agar API fail ho jaye to
                // purani static prices hi rehne do,
                // kuch mat todo.
                cachedBasePrices = {};

                return cachedBasePrices;

            });

        return basePricesFetchPromise;

    }


    // =========================================
    // APPLY DYNAMIC PRICES FOR CURRENT PROGRAM
    //
    // Sirf un leaf elements ko touch karta hay jinka
    // text abhi bhi static default price se match
    // karta hay, aur jo pehle process nahi hue
    // (data-price-applied se track karte hain taake
    // setTimeout re-checks me double-replace na ho).
    // =========================================

    function applyDynamicPricing() {

        fetchBasePrices().then(function (basePrices) {

            // normalizedProgram (lowercase, ascii, URL se)
            // ko API ki actual key me convert karo, phir
            // basePrices se uska object nikalo.
            //
            // Fallback chain: mapping table -> uppercase
            // guess -> as-is guess. Agar kuch bhi match
            // nahi hua to kuch mat chhedo, static rehne do.
            const mappedKey =
                programToBasePricesKey[normalizedProgram];

            const programPrices =
                basePrices[mappedKey] ||
                basePrices[normalizedProgram.toUpperCase()] ||
                basePrices[normalizedProgram];

            if (!programPrices) {

                return;

            }


            document
                .querySelectorAll("*")
                .forEach(function (el) {

                    if (el.children.length !== 0) {

                        return;

                    }

                    if (el.dataset.priceApplied === "true") {

                        return;

                    }

                    const text = el.textContent.trim();

                    const packageKey =
                        staticDefaultPrices[text];

                    if (!packageKey) {

                        return;

                    }

                    // is program me yeh package exist hi
                    // nahi karta (e.g. EUD/EUX me premium
                    // nahi hota) - skip, mat chhedo
                    if (
                        !(packageKey in programPrices)
                    ) {

                        return;

                    }

                    const newPrice =
                        programPrices[packageKey];

                    el.textContent =
                        formatPriceValue(newPrice);

                    el.dataset.priceApplied = "true";

                });

        });

    }


    // =========================================
    // CALL SITES
    //
    // Same pattern jaisa applyProgramCardVisibility
    // ke liye use ho raha hay - initial + safety
    // re-checks + window load (neeche jo pehle se
    // maujood hay usi me merge hoga).
    // =========================================

    applyDynamicPricing();

    setTimeout(applyDynamicPricing, 100);
    setTimeout(applyDynamicPricing, 250);
    setTimeout(applyDynamicPricing, 500);
    setTimeout(applyDynamicPricing, 1000);



    // =========================================
    // IF NO PROGRAM FOUND
    // =========================================

    if (!program) {

        const popup =
            document.getElementById(
                "program-popup"
            );


        if (popup) {

            // popup.style.display = "flex";

        }


        return;

    }



    // =========================================
    // PROGRAM GALLERY MAP
    // =========================================

    const programGalleryMap = {

        "stx":
            "product-stx",

        "htx":
            "product-htx",

        "hhx":
            "product-hhx",

        "hf":
            "product-hf",

        "eux":
            "product-eux",

        "eud":
            "product-eud",


        "sosuassistent":
            "product-other",

        "sosuhjaelper":
            "product-other",

        "frisoer":
            "product-other",

        "kosmetolog":
            "product-other",

        "paedagog":
            "product-other",

        "pau":
            "product-other",

        "ernaeringsassistent":
            "product-other"

    };


    const galleryClass =
        programGalleryMap[program]
        ||
        "product-other";



    // =========================================
    // HIDE ALL GALLERIES
    // =========================================

    const allGalleries = [

        "product-stx",

        "product-htx",

        "product-hhx",

        "product-hf",

        "product-eux",

        "product-eud",

        "product-other"

    ];


    allGalleries.forEach(
        function (className) {

            const galleries =
                document.querySelectorAll(
                    "." + className
                );


            galleries.forEach(
                function (gallery) {

                    gallery.style.display =
                        "none";

                }
            );

        }
    );



    // =========================================
    // SHOW SELECTED GALLERY
    // =========================================

    const selectedGalleries =
        document.querySelectorAll(
            "." + galleryClass
        );


    selectedGalleries.forEach(
        function (gallery) {

            gallery.style.display =
                "block";

        }
    );



    // =========================================
    // BUILD CONFIGURATOR URL
    // =========================================

    function buildConfiguratorUrl(
        packageName,
        installment
    ) {

        let url =
            "https://studenterhue.studentlife.dk/studentlife/";


        // PACKAGE

        url +=
            "?package=" +
            encodeURIComponent(
                packageName
            );


        // PROGRAM

        url +=
            "&program=" +
            encodeURIComponent(
                program
            );


        // INSTALLMENT

        if (
            installment === true
        ) {

            url +=
                "&installment=yes";

        }


        // TRACKING

        url +=
            "&ref=homepage";


        url +=
            "&utm_source=studentlife_main";


        return url;

    }



    // =========================================
    // UPDATE ALL PACKAGE LINKS
    // =========================================

    function updatePackageLinks() {

        const installmentActive =
            isInstallmentMode();


        document
            .querySelectorAll(
                ".package-buttons"
            )
            .forEach(
                function (group) {


                    // =====================================
                    // FIND BUTTONS
                    // =====================================

                    const embroidery =
                        group.querySelector(
                            ".btn-embroidery"
                        );


                    const standard =
                        group.querySelector(
                            ".btn-standard"
                        );


                    const premium =
                        group.querySelector(
                            ".btn-premium"
                        );


                    const luksus =
                        group.querySelector(
                            ".btn-luksus"
                        );



                    // =====================================
                    // BASIC / EMBROIDERY
                    //
                    // PACKAGE = basichue
                    // NEVER INSTALLMENT
                    // =====================================

                    if (embroidery) {

                        embroidery.href =
                            buildConfiguratorUrl(
                                "basichue",
                                false
                            );


                        embroidery
                            .classList
                            .add(
                                "start-configurator-btn"
                            );


                        embroidery
                            .dataset
                            .configurator =
                            "gradcap";

                    }



                    // =====================================
                    // STANDARD
                    //
                    // NEVER INSTALLMENT
                    // =====================================

                    if (standard) {

                        standard.href =
                            buildConfiguratorUrl(
                                "standard",
                                false
                            );


                        standard
                            .classList
                            .add(
                                "start-configurator-btn"
                            );


                        standard
                            .dataset
                            .configurator =
                            "gradcap";

                    }



                    // =====================================
                    // PREMIUM
                    //
                    // INSTALLMENT ONLY WHEN ACTIVE
                    // =====================================

                    if (premium) {

                        premium.href =
                            buildConfiguratorUrl(
                                "premium",
                                installmentActive
                            );


                        premium
                            .classList
                            .add(
                                "start-configurator-btn"
                            );


                        premium
                            .dataset
                            .configurator =
                            "gradcap";

                    }



                    // =====================================
                    // LUKSUS
                    //
                    // EXISTING BEHAVIOR UNCHANGED
                    // =====================================

                    if (luksus) {

                        luksus.href =
                            buildConfiguratorUrl(
                                "luksus",
                                installmentActive
                            );


                        luksus
                            .classList
                            .add(
                                "start-configurator-btn"
                            );


                        luksus
                            .dataset
                            .configurator =
                            "gradcap";

                    }

                }
            );

    }



    // =========================================
    // INITIAL LINKS
    // =========================================

    updatePackageLinks();



    // =========================================
    // GET PAYMENT TOGGLE BUTTONS
    // =========================================

    const withoutInstallmentBtn =
        document.querySelector(
            "#without-installment-btn"
        );


    const withInstallmentBtn =
        document.querySelector(
            "#with-installment-btn"
        );



    // =========================================
    // WITHOUT INSTALLMENT CLICK
    // =========================================

    if (withoutInstallmentBtn) {

        withoutInstallmentBtn
            .addEventListener(
                "click",
                function () {


                    /*
                     Main pricing script pehle
                     is-installment remove karega.

                     Uske baad cards + links refresh.
                    */


                    setTimeout(
                        function () {

                            updatePackageLinks();

                            applyProgramCardVisibility();

                        },
                        20
                    );


                    setTimeout(
                        applyProgramCardVisibility,
                        100
                    );

                }
            );

    }



    // =========================================
    // WITH INSTALLMENT CLICK
    // =========================================

    if (withInstallmentBtn) {

        withInstallmentBtn
            .addEventListener(
                "click",
                function () {


                    /*
                     Main pricing script pehle
                     is-installment add karega.

                     Phir embroidery ALWAYS hide hogi.
                    */


                    setTimeout(
                        function () {

                            updatePackageLinks();

                            applyProgramCardVisibility();

                        },
                        20
                    );


                    setTimeout(
                        applyProgramCardVisibility,
                        100
                    );

                }
            );

    }



    // =========================================
    // WATCH PAYMENT MODE CHANGES
    // =========================================

    const pricingSection =
        getPricingSection();


    if (
        pricingSection &&
        typeof MutationObserver !==
            "undefined"
    ) {

        const observer =
            new MutationObserver(
                function (mutations) {

                    let shouldUpdate =
                        false;


                    mutations.forEach(
                        function (mutation) {

                            if (
                                mutation.type ===
                                    "attributes"
                                &&
                                (
                                    mutation.attributeName ===
                                        "class"
                                    ||
                                    mutation.attributeName ===
                                        "data-payment-mode"
                                )
                            ) {

                                shouldUpdate =
                                    true;

                            }

                        }
                    );


                    if (shouldUpdate) {

                        // LINKS

                        updatePackageLinks();


                        // PREMIUM + EMBROIDERY VISIBILITY

                        applyProgramCardVisibility();

                    }

                }
            );


        observer.observe(
            pricingSection,
            {

                attributes: true,

                attributeFilter: [
                    "class",
                    "data-payment-mode"
                ]

            }
        );

    }



    // =========================================
    // FINAL SAFETY AFTER FULL PAGE LOAD
    // =========================================

    window.addEventListener(
        "load",
        function () {

            applyProgramCardVisibility();

            applyDynamicPricing();


            setTimeout(
                function () {

                    applyProgramCardVisibility();
                    applyDynamicPricing();

                },
                200
            );


            setTimeout(
                function () {

                    applyProgramCardVisibility();
                    applyDynamicPricing();

                },
                500
            );


            setTimeout(
                function () {

                    applyProgramCardVisibility();
                    applyDynamicPricing();

                },
                1000
            );

        }
    );

});

// =========================================
// SCHOOL FROM THE POPUP (?school=)
//
// Pass it on to the cap configurator for every
// link on the page, including the package cards
// built inside Elementor.
// =========================================

["mousedown", "click"].forEach(function (type) {

    document.addEventListener(type, function (e) {

        const school = new URLSearchParams(window.location.search).get("school");
        const link = e.target.closest && e.target.closest('a[href*="studenterhue.studentlife.dk/studentlife"]');

        if (!school || !link) return;

        const url = new URL(link.href);
        url.searchParams.set("school", school);
        link.href = url.toString();

    }, true);

});
