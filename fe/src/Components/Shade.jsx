import React, { useState, useEffect, useRef } from 'react';
import { translateTextToArabic } from '../utils/arabicTranslator';
import img1 from '../assets/shadeimages/glimmer.webp';
import img2 from '../assets/shadeimages/none.webp';
import img3 from '../assets/shadeimages/shade.webp';

const Shade = ({ selectedOptions = {}, onOptionChange, program, visibilityConfig = {}, pakke }) => {
    const isVisible = (key) => visibilityConfig?.['SKYGGE_' + key] !== false;
    const getDefaultShadeType = () => pakke === 'basichue' ? 'Shiny' : 'Mat';
    const getDefaultMaterialType = () => 'Uden kant';
    const getDefaultShadowTapeColor = () => 'INGEN';
    const cameraTriggers = useRef({});

    const [selectedShadeType, setSelectedShadeType] = useState(
        pakke === 'basichue' ? 'Shiny' : (selectedOptions.Type || getDefaultShadeType())
    );
    const [selectedMaterialType, setSelectedMaterialType] = useState(selectedOptions.Materiale || getDefaultMaterialType());
    const [selectedShadowTapeColor, setSelectedShadowTapeColor] = useState(selectedOptions.Skyggebånd || getDefaultShadowTapeColor());
    const [engravingLine1, setEngravingLine1] = useState(selectedOptions['Skyggegravering Line 1'] || '');
    const [inputLine1, setInputLine1] = useState(selectedOptions['Skyggegravering Line 1'] || '');

    const [engravingLine2, setEngravingLine2] = useState(selectedOptions['Skyggegravering Line 2'] || '');
    const [inputLine2, setInputLine2] = useState(selectedOptions['Skyggegravering Line 2'] || '');

    const [engravingLine3, setEngravingLine3] = useState(selectedOptions['Skyggegravering Line 3'] || '');
    const [inputLine3, setInputLine3] = useState(selectedOptions['Skyggegravering Line 3'] || '');

    const [isConvertingLine1Arabic, setIsConvertingLine1Arabic] = useState(false);
    const [isConvertingLine2Arabic, setIsConvertingLine2Arabic] = useState(false);
    const [isConvertingLine3Arabic, setIsConvertingLine3Arabic] = useState(false);

    const handleConvertLine1Arabic = async () => {
        if (isConvertingLine1Arabic || !inputLine1.trim()) return;
        setIsConvertingLine1Arabic(true);
        try {
            const arabic = await translateTextToArabic(inputLine1, 30);
            if (arabic) setInputLine1(arabic);
        } catch (err) {
            console.error('Error converting line 1 to Arabic:', err);
        } finally {
            setIsConvertingLine1Arabic(false);
        }
    };

    const handleConvertLine2Arabic = async () => {
        if (isConvertingLine2Arabic || !inputLine2.trim()) return;
        setIsConvertingLine2Arabic(true);
        try {
            const arabic = await translateTextToArabic(inputLine2, 30);
            if (arabic) setInputLine2(arabic);
        } catch (err) {
            console.error('Error converting line 2 to Arabic:', err);
        } finally {
            setIsConvertingLine2Arabic(false);
        }
    };

    const handleConvertLine3Arabic = async () => {
        if (isConvertingLine3Arabic || !inputLine3.trim()) return;
        setIsConvertingLine3Arabic(true);
        try {
            const arabic = await translateTextToArabic(inputLine3, 30);
            if (arabic) setInputLine3(arabic);
        } catch (err) {
            console.error('Error converting line 3 to Arabic:', err);
        } finally {
            setIsConvertingLine3Arabic(false);
        }
    };

    useEffect(() => { setInputLine1(selectedOptions['Skyggegravering Line 1'] || ''); }, [selectedOptions['Skyggegravering Line 1']]);
    useEffect(() => { setInputLine2(selectedOptions['Skyggegravering Line 2'] || ''); }, [selectedOptions['Skyggegravering Line 2']]);
    useEffect(() => { setInputLine3(selectedOptions['Skyggegravering Line 3'] || ''); }, [selectedOptions['Skyggegravering Line 3']]);

    useEffect(() => {
        const allowed = (pakke === 'basichue') ? ['Shiny', 'Blank'] : null;
        if (allowed && !allowed.includes(selectedShadeType)) {
            setSelectedShadeType('Shiny');
        }
    }, [selectedShadeType, pakke]);

    const canvasLine1Ref = useRef(document.createElement('canvas'));
    const canvasLine2Ref = useRef(document.createElement('canvas'));
    const canvasLine3Ref = useRef(document.createElement('canvas'));

    const lastAppliedLine1Ref = useRef(selectedOptions['Skyggegravering Line 1'] || '');
    const lastAppliedLine2Ref = useRef(selectedOptions['Skyggegravering Line 2'] || '');
    const lastAppliedLine3Ref = useRef(selectedOptions['Skyggegravering Line 3'] || '');

    // Updated: Now sends 1×1 transparent image when text is empty
    const renderLineToCanvas = (text, canvasRef, messagePrefix) => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        // If empty text
        if (!text || text.trim() === "") {
            canvas.width = 1;
            canvas.height = 1;
            ctx.clearRect(0, 0, 1, 1);
            const emptyBase64 = canvas.toDataURL("image/png");
            const message = messagePrefix + emptyBase64;

            ["preview-iframe", "preview-iframe2"].forEach((id) => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(message, "*");
                }
            });
            return;
        }

        // --- FIXED FONT SIZE ---
        const fontSize = 120;
        const fontFamily = "Arial";

        ctx.font = `${fontSize}px ${fontFamily}`;

        canvas.width = 2800;
        canvas.height = 512;

        ctx.font = `${fontSize}px ${fontFamily}`;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(-1, 1);

        // styling
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        ctx.fillText(text, 0, 0);

        // STEP 5 — export
        const base64Image = canvas.toDataURL("image/png", 10);
        const message = messagePrefix + base64Image;

        ["preview-iframe", "preview-iframe2"].forEach((id) => {
            const iframe = document.getElementById(id);
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage(message, "*");
            }
        });
    };

    const handleApplyLine1 = () => {
        const clean = inputLine1.trim();
        if (!clean) return;
        if (clean === lastAppliedLine1Ref.current) return;

        lastAppliedLine1Ref.current = clean;
        setEngravingLine1(inputLine1);
        onOptionChange('Skyggegravering Line 1', inputLine1);
        renderLineToCanvas(inputLine1, canvasLine1Ref, 'EngravingLine1Image');
        ['preview-iframe', 'preview-iframe2'].forEach(id => {
            const iframe = document.getElementById(id);
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage(`engravingLine1:${inputLine1}`, "*");
                iframe.contentWindow.postMessage("skyggegravering camera", "*");
            }
        });
        cameraTriggers.current["sky_grav1"] = true;
    };

    const handleClearLine1 = () => {
        if (!lastAppliedLine1Ref.current && !inputLine1) return;
        setInputLine1('');
        setEngravingLine1('');
        onOptionChange('Skyggegravering Line 1', '');
        if (lastAppliedLine1Ref.current) {
            lastAppliedLine1Ref.current = '';
            renderLineToCanvas('', canvasLine1Ref, 'EngravingLine1Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage('engravingLine1:', "*");
                }
            });
        }
    };

    const handleApplyLine2 = () => {
        const clean = inputLine2.trim();
        if (!clean) return;
        if (clean === lastAppliedLine2Ref.current) return;

        lastAppliedLine2Ref.current = clean;
        setEngravingLine2(inputLine2);
        onOptionChange('Skyggegravering Line 2', inputLine2);
        renderLineToCanvas(inputLine2, canvasLine2Ref, 'EngravingLine2Image');
        ['preview-iframe', 'preview-iframe2'].forEach(id => {
            const iframe = document.getElementById(id);
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage(`engravingLine2:${inputLine2}`, "*");
                iframe.contentWindow.postMessage("skyggegravering camera", "*");
            }
        });
        cameraTriggers.current["sky_grav2"] = true;
    };

    const handleClearLine2 = () => {
        if (!lastAppliedLine2Ref.current && !inputLine2) return;
        setInputLine2('');
        setEngravingLine2('');
        onOptionChange('Skyggegravering Line 2', '');
        if (lastAppliedLine2Ref.current) {
            lastAppliedLine2Ref.current = '';
            renderLineToCanvas('', canvasLine2Ref, 'EngravingLine2Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage('engravingLine2:', "*");
                }
            });
        }
    };

    const handleApplyLine3 = () => {
        const clean = inputLine3.trim();
        if (!clean) return;
        if (clean === lastAppliedLine3Ref.current) return;

        lastAppliedLine3Ref.current = clean;
        setEngravingLine3(inputLine3);
        onOptionChange('Skyggegravering Line 3', inputLine3);
        renderLineToCanvas(inputLine3, canvasLine3Ref, 'EngravingLine3Image');
        ['preview-iframe', 'preview-iframe2'].forEach(id => {
            const iframe = document.getElementById(id);
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage(`engravingLine3:${inputLine3}`, "*");
                iframe.contentWindow.postMessage("skyggegravering camera", "*");
            }
        });
        cameraTriggers.current["sky_grav3"] = true;
    };

    const handleClearLine3 = () => {
        if (!lastAppliedLine3Ref.current && !inputLine3) return;
        setInputLine3('');
        setEngravingLine3('');
        onOptionChange('Skyggegravering Line 3', '');
        if (lastAppliedLine3Ref.current) {
            lastAppliedLine3Ref.current = '';
            renderLineToCanvas('', canvasLine3Ref, 'EngravingLine3Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage('engravingLine3:', "*");
                }
            });
        }
    };

    const handleKeyPressLine1 = (e) => {
        if (e.key === 'Enter') {
            handleApplyLine1();
        }
    };

    const handleKeyPressLine2 = (e) => {
        if (e.key === 'Enter') {
            handleApplyLine2();
        }
    };

    const handleKeyPressLine3 = (e) => {
        if (e.key === 'Enter') {
            handleApplyLine3();
        }
    };

    // Initial render - only if text is non-empty
    useEffect(() => {
        if (engravingLine1 && engravingLine1.trim()) {
            lastAppliedLine1Ref.current = engravingLine1.trim();
            renderLineToCanvas(engravingLine1, canvasLine1Ref, 'EngravingLine1Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(`engravingLine1:${engravingLine1}`, "*");
                }
            });
        }
        if (engravingLine2 && engravingLine2.trim()) {
            lastAppliedLine2Ref.current = engravingLine2.trim();
            renderLineToCanvas(engravingLine2, canvasLine2Ref, 'EngravingLine2Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(`engravingLine2:${engravingLine2}`, "*");
                }
            });
        }
        if (engravingLine3 && engravingLine3.trim()) {
            lastAppliedLine3Ref.current = engravingLine3.trim();
            renderLineToCanvas(engravingLine3, canvasLine3Ref, 'EngravingLine3Image');
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(`engravingLine3:${engravingLine3}`, "*");
                }
            });
        }
    }, []);

    // Rest of your original effects (completely unchanged)
    useEffect(() => { onOptionChange('Type', selectedShadeType); }, [selectedShadeType]);
    useEffect(() => { onOptionChange('Materiale', selectedMaterialType); }, [selectedMaterialType]);
    useEffect(() => { onOptionChange('Skyggebånd', selectedShadowTapeColor); }, [selectedShadowTapeColor]);

    // useEffect(() => {
    //     const colorMap = { 'mat': 'Skygge:Shiny', 'shiny': 'Skygge:Blank', 'glimmer': 'Skygge:Shimmer', 'shimmer': 'Skygge:Glimmer' };
    //     const message = colorMap[selectedShadeType.toLowerCase()];
    //     if (message) {
    //         ['preview-iframe', 'preview-iframe2'].forEach(id => {
    //             const iframe = document.getElementById(id);
    //             if (iframe?.contentWindow) {
    //                 iframe.contentWindow.postMessage(message, "*");
    //                 if (cameraTriggers.current["shade"]) {
    //                     iframe.contentWindow.postMessage("shade camera", "*");
    //                 }
    //             }
    //         });
    //         cameraTriggers.current["shade"] = true;
    //     }
    // }, [selectedShadeType]);

    useEffect(() => {
        const colorMap = {
            'mat': 'Skygge:Shiny',
            'shiny': 'Skygge:Blank',
            'glimmer': 'Skygge:Shimmer',
            'shimmer': 'Skygge:Glimmer'
        };

        const message = colorMap[selectedShadeType.toLowerCase()];

        if (message) {

            // NEW: shimmer/glimmer pe material auto none
            if (
                selectedShadeType.toLowerCase() === 'glimmer' ||
                selectedShadeType.toLowerCase() === 'shimmer'
            ) {
                setSelectedMaterialType('Uden kant');
            }

            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);

                if (iframe?.contentWindow) {

                    // Existing shade message
                    iframe.contentWindow.postMessage(message, "*");

                    // NEW: send material none message
                    if (
                        selectedShadeType.toLowerCase() === 'glimmer' ||
                        selectedShadeType.toLowerCase() === 'shimmer'
                    ) {
                        iframe.contentWindow.postMessage('SkyggeMateriale:none', "*");
                    }

                    if (cameraTriggers.current["shade"]) {
                        iframe.contentWindow.postMessage("shade camera", "*");
                    }
                }
            });

            cameraTriggers.current["shade"] = true;
        }
    }, [selectedShadeType]);

    useEffect(() => {

        // ALWAYS NONE for Glimmer/Shimmer
        if (
            selectedShadeType === 'Glimmer' ||
            selectedShadeType === 'Shimmer'
        ) {

            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);

                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage('SkyggeMateriale:none', "*");
                }
            });

            return;
        }

        const colorMap = {
            'uden kant': 'SkyggeMateriale:none',
            'med kant': 'SkyggeMateriale:Med kant'
        };

        const message = colorMap[selectedMaterialType.toLowerCase()];

        if (message) {
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);

                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(message, "*");

                    if (cameraTriggers.current["shade2"]) {
                        iframe.contentWindow.postMessage("shade camera", "*");
                    }
                }
            });

            cameraTriggers.current["shade2"] = true;
        }

    }, [selectedMaterialType, selectedShadeType]);

    useEffect(() => {
        const colorMap = { 'ingen': 'skyggeband:none', 'guld': 'skyggeband:guld', 'sølv': 'skyggeband:sølv' };
        const message = colorMap[selectedShadowTapeColor.toLowerCase()];
        if (message) {
            ['preview-iframe', 'preview-iframe2'].forEach(id => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(message, "*");
                    if (cameraTriggers.current["skygge"]) {
                        iframe.contentWindow.postMessage("skyggeband camera", "*");
                    }
                }
            });
            cameraTriggers.current["skygge"] = true;
        }
    }, [selectedShadowTapeColor]);

    const getMaterialOptions = () => {
        let options = [];
        switch (selectedShadeType) {
            case 'Mat': options = ['Uden kant']; break;
            case 'Shiny': options = ['Uden kant', 'Med kant']; break;
            case 'Glimmer': options = ['Uden kant', 'Med kant']; break;
            case 'Shimmer': options = ['Uden kant', 'Med kant']; break;
            default: options = ['Uden kant', 'Med kant']; break;
        }
        return options.filter(opt => isVisible(`Materiale_${opt}`));
    };

    useEffect(() => {

        // FORCE none on Glimmer/Shimmer
        if (
            selectedShadeType === 'Glimmer' ||
            selectedShadeType === 'Shimmer'
        ) {
            setSelectedMaterialType('Uden kant');
            onOptionChange('Materiale', 'Uden kant');
            return;
        }

        const materialOptions = getMaterialOptions();

        if (
            materialOptions.length > 0 &&
            !materialOptions.includes(selectedMaterialType)
        ) {
            setSelectedMaterialType(materialOptions[0]);
            onOptionChange('Materiale', materialOptions[0]);
        }

    }, [selectedShadeType]);

    let shadeTypeOptions = [
        { name: 'Mat', value: 'Mat', color: '#2d2d2e' },
        { name: 'Shiny', value: 'Shiny', img: img3 },
        { name: 'Glimmer', value: 'Glimmer', color: '#5d5d5e' },
        { name: 'Shimmer', value: 'Shimmer', img: img1 },
    ].filter(opt => isVisible(`Type_${opt.name}`));
    const isSTU = program?.toLowerCase() === 'stu';
    const isLandmand = program?.toLowerCase() === 'landmand';
    if (isSTU) {
        const allowedSTUShade = ['Mat', 'Shiny', 'Glimmer', 'Blank']; // Including 'Mat' and 'Blank' for safety
        shadeTypeOptions = shadeTypeOptions.filter(opt => allowedSTUShade.includes(opt.name));
    }
    
    if (pakke === 'basichue') {
        const allowedBudgetShade = ['Shiny', 'Blank'];
        shadeTypeOptions = shadeTypeOptions.filter(opt => allowedBudgetShade.includes(opt.name));
    }
    if (isLandmand) {
        const allowedShade = ['Mat', 'Shiny', 'Glimmer', 'Blank'];
        shadeTypeOptions = shadeTypeOptions.filter(opt => allowedShade.includes(opt.name));
    }


    const shadowTapeColorOptions = [
        { name: 'INGEN', value: 'INGEN', img: img2 },
        { name: 'Guld', value: 'Guld', color: '#bb9300' },
        { name: 'Sølv', value: 'Sølv', color: '#C0C0C0' }
    ].filter(opt => isVisible(`Skyggebånd_${opt.name}`));

    const Selector = ({ label, currentSelection, onSelectionChange, options }) => (
        <div className="space-y-4 mt-6">
            <div className="flex items-center justify-between">
                <div><label className="text-sm font-semibold text-slate-700">{label}</label></div>
            </div>
            <div className="flex space-x-3">
                {options.map((option) => (
                    <button
                        key={option.value}
                        onClick={() => onSelectionChange(option.value)}
                        className={`w-12 h-12 rounded-xl border-2 transition-all duration-200 hover:scale-110 flex items-center justify-center ${currentSelection === option.value
                            ? 'border-slate-800 ring-2 ring-slate-800 ring-offset-2'
                            : 'border-slate-200 hover:border-slate-400'
                            }`}
                        style={option.color ? { backgroundColor: option.color } : {}}
                        title={option.name}
                    >
                        {option.img && <img src={option.img} alt={option.name} className="w-8 h-8 object-contain" />}
                    </button>
                ))}
            </div>
            <p className="text-sm mt-2 text-slate-700">Valgt: {currentSelection}</p>
        </div>
    );

    const TypeSelector = ({ label, currentSelection, onSelectionChange, options }) => (
        <div className="space-y-4 mt-6">
            <div>
                <label className="text-sm font-semibold text-slate-700">{label}</label>
                <div className="flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {currentSelection}
                    </span>
                </div>
            </div>
            <div className="flex space-x-3">
                {options.map((type) => (
                    <button
                        key={type}
                        onClick={() => onSelectionChange(type)}
                        className={`px-6 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${currentSelection === type
                            ? 'bg-blue-600 text-white shadow-md'
                            : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:shadow-sm'
                            }`}
                    >
                        {type}
                    </button>
                ))}
            </div>
        </div>
    );

    return (
        <>
            <div className="space-y-2 mt-8">
                <h3 className="text-2xl font-bold text-slate-900">SKYGGE</h3>
            </div>

            <Selector label="Type" currentSelection={selectedShadeType} onSelectionChange={setSelectedShadeType} options={shadeTypeOptions} />

            {pakke !== 'basichue' && (
                <>
                    {selectedShadeType !== 'Glimmer' && selectedShadeType !== 'Shimmer' && (
                        <TypeSelector label="Materiale" currentSelection={selectedMaterialType} onSelectionChange={setSelectedMaterialType} options={getMaterialOptions()} />
                    )}
                    <Selector label="Skyggebånd" currentSelection={selectedShadowTapeColor} onSelectionChange={setSelectedShadowTapeColor} options={shadowTapeColorOptions} />
                </>
            )}

            <div className="bg-white/70 border border-white/50 rounded-2xl mt-6">
                <div className="flex items-center justify-between mb-3">
                    <div><h4 className="font-semibold text-slate-800">Skyggegravering</h4></div>
                </div>
                <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3 mb-4 flex items-start gap-2 text-xs font-medium text-amber-900 shadow-sm">
                    <span className="text-base shrink-0">💡</span>
                    <span>Hvis du konverterer teksten til arabisk, skal du bagefter klikke på “Anvend tekst”, før den vises på huen.</span>
                </div>
                <div className="space-y-4">
                    <div className="relative">
                        <span className="inline-flex items-center px-3 pt-2 rounded-full text-xs font-bold">Maks. 30 Tegn</span>
                        <input type="text" value={inputLine1} onChange={(e) => setInputLine1(e.target.value)} onKeyDown={handleKeyPressLine1} placeholder="Linje 1" maxLength={30}
                            className="w-full mt-2 mb-1 px-4 py-4 rounded-2xl border-2 border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white/80 backdrop-blur-sm text-slate-700 placeholder-slate-400" />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-1">
                            <button
                                type="button"
                                onClick={handleConvertLine1Arabic}
                                disabled={isConvertingLine1Arabic || !inputLine1.trim()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-95"
                            >
                                {isConvertingLine1Arabic ? (
                                    <>
                                        <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <span>Oversætter...</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="text-sm">🌐</span>
                                        <span>Konverter til arabisk</span>
                                    </>
                                )}
                            </button>
                            <div className="flex items-center space-x-4">
                                <button
                                    type="button"
                                    onClick={handleApplyLine1}
                                    className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline transition-all duration-200"
                                >
                                    Anvend tekst
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClearLine1}
                                    className="text-sm font-semibold text-red-500 hover:text-red-700 hover:underline transition-all duration-200"
                                >
                                    Ryd tekst
                                </button>
                            </div>
                        </div>

                        <span className="inline-flex items-center px-3 pt-2 rounded-full text-xs font-bold">Maks. 30 Tegn</span>
                        <input type="text" value={inputLine2} onChange={(e) => setInputLine2(e.target.value)} onKeyDown={handleKeyPressLine2} placeholder="Linje 2" maxLength={30}
                            className="w-full mt-2 mb-1 px-4 py-4 rounded-2xl border-2 border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white/80 backdrop-blur-sm text-slate-700 placeholder-slate-400" />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-1">
                            <button
                                type="button"
                                onClick={handleConvertLine2Arabic}
                                disabled={isConvertingLine2Arabic || !inputLine2.trim()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-95"
                            >
                                {isConvertingLine2Arabic ? (
                                    <>
                                        <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <span>Oversætter...</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="text-sm">🌐</span>
                                        <span>Konverter til arabisk</span>
                                    </>
                                )}
                            </button>
                            <div className="flex items-center space-x-4">
                                <button
                                    type="button"
                                    onClick={handleApplyLine2}
                                    className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline transition-all duration-200"
                                >
                                    Anvend tekst
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClearLine2}
                                    className="text-sm font-semibold text-red-500 hover:text-red-700 hover:underline transition-all duration-200"
                                >
                                    Ryd tekst
                                </button>
                            </div>
                        </div>

                        <span className="inline-flex items-center px-3 pt-2 rounded-full text-xs font-bold">Maks. 30 Tegn</span>
                        <input type="text" value={inputLine3} onChange={(e) => setInputLine3(e.target.value)} onKeyDown={handleKeyPressLine3} placeholder="Linje 3" maxLength={30}
                            className="w-full mt-2 mb-1 px-4 py-4 rounded-2xl border-2 border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white/80 backdrop-blur-sm text-slate-700 placeholder-slate-400" />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
                            <button
                                type="button"
                                onClick={handleConvertLine3Arabic}
                                disabled={isConvertingLine3Arabic || !inputLine3.trim()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-95"
                            >
                                {isConvertingLine3Arabic ? (
                                    <>
                                        <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <span>Oversætter...</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="text-sm">🌐</span>
                                        <span>Konverter til arabisk</span>
                                    </>
                                )}
                            </button>
                            <div className="flex items-center space-x-4">
                                <button
                                    type="button"
                                    onClick={handleApplyLine3}
                                    className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline transition-all duration-200"
                                >
                                    Anvend tekst
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClearLine3}
                                    className="text-sm font-semibold text-red-500 hover:text-red-700 hover:underline transition-all duration-200"
                                >
                                    Ryd tekst
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Shade;