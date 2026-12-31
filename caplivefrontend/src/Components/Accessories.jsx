import React, { useEffect, useRef, useState } from 'react';
import { getTilbehorForTier, hueæskeToTier, syncTilbehorToIframes } from '../utils/tilbehorDefaults';
import { sendToActiveIframe } from '../utils/iframeMessenger';

import { ToggleTiles } from "./ui";
const SearchableFlagSelect = ({ selectedFlag, programFlags, onSelectFlag, placeholder = "Vælg flag...", isPremium = false, isFree = false }) => {
    const showAsFree = isFree || isPremium;
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside, { passive: true });
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, []);

    useEffect(() => {
        if (!isOpen || !menuRef.current) return;
        const raf = requestAnimationFrame(() => {
            const menu = menuRef.current;
            if (!menu) return;
            const container = menu.closest('[data-config-scroll="true"]');
            if (!container) return;
            const menuRect = menu.getBoundingClientRect();
            const containerRect = container.getBoundingClientRect();
            const overflowBottom = menuRect.bottom - containerRect.bottom + 16;
            if (overflowBottom > 0) {
                container.scrollBy({ top: overflowBottom, behavior: 'smooth' });
            }
        });
        return () => cancelAnimationFrame(raf);
    }, [isOpen]);

    const filteredFlags = programFlags.filter(flag =>
        flag.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={dropdownRef} className="relative w-full">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white text-slate-700 font-medium text-left shadow-xs"
            >
                <span className={selectedFlag ? 'text-slate-800 font-medium' : 'text-slate-400'}>
                    {selectedFlag
                        ? `${selectedFlag.name} ${!showAsFree && selectedFlag.price > 0 ? `(+${selectedFlag.price} DKK)` : '(Inkluderet)'}`
                        : placeholder
                    }
                </span>
                <svg className={`w-5 h-5 text-slate-400 transition-transform duration-200 ml-2 shrink-0 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {isOpen && (
                <div
                    ref={menuRef}
                    className="absolute top-full z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-2 animate-in fade-in zoom-in-95 duration-150"
                >
                    <div className="relative">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Søg efter flag..."
                            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-sm text-slate-700 bg-slate-50 placeholder-slate-400 outline-none"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">🔍</span>
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold w-4 h-4 rounded-full flex items-center justify-center bg-slate-200"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    <div
                        className="max-h-56 overflow-y-auto overscroll-contain divide-y divide-slate-100 rounded-xl"
                        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                onSelectFlag('');
                                setIsOpen(false);
                                setSearchTerm('');
                            }}
                            className={`w-full text-left px-3 py-2.5 text-sm transition-colors flex items-center justify-between ${!selectedFlag ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                            <span>Vælg flag... (Ryd valg)</span>
                            {!selectedFlag && <span>✓</span>}
                        </button>

                        {filteredFlags.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400 italic">
                                Ingen flag fundet matching "{searchTerm}"
                            </div>
                        ) : (
                            filteredFlags.map((flag) => {
                                const isSelected = String(selectedFlag?.id) === String(flag.id);
                                return (
                                    <button
                                        key={flag.id}
                                        type="button"
                                        onClick={() => {
                                            onSelectFlag(flag.id);
                                            setIsOpen(false);
                                            setSearchTerm('');
                                        }}
                                        className={`w-full text-left px-3 py-2.5 text-sm transition-colors flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-700 hover:bg-slate-50'}`}
                                    >
                                        <span>{flag.name}</span>
                                        <span className="text-xs text-slate-400 font-medium">
                                            {!showAsFree && flag.price > 0 ? `+${flag.price} DKK` : 'Inkluderet'}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const AccessorySelector = ({ label, currentSelection, onSelectionChange, accessoryOptions }) => (
    <ToggleTiles label={label} options={accessoryOptions} current={currentSelection} onPick={onSelectionChange} />
);

const Accessories = ({ selectedOptions = {}, onOptionChange, errors, setErrors, pakke, programFlags = [], visibilityConfig = {} }) => {
    const isVisible = (key) => visibilityConfig?.['TILBEHOR_' + key] !== false;
    const isPremium = (pakke || '').toLowerCase() === 'premium';
    const isLuksus = (pakke || '').toLowerCase() === 'luksus';
    const cameraTriggers = useRef({});
    const tilbehor = selectedOptions?.TILBEHØR || {};

    const korkardeCanvasRef = useRef(document.createElement('canvas'));

    const accessoryOptions = [
        { name: 'Yes', value: 'Yes', icon: '✔️' },
        { name: 'No', value: 'No', icon: '❌' },
    ];

    const hatBoxTypes = ['Standard', 'Luksus æske', 'Premium æske'].filter(opt => isVisible(`Hueæske_${opt}`));
    const premiumaske = ['Sort velour', 'Kunstlæderæske', 'Hvid kunstlæderæske'].filter(opt => isVisible(`Premiumæske_${opt}`) && (opt !== 'Hvid kunstlæderæske' || isVisible(`Premiumæske_Hvid læderæske`)));

    const selectedHatBoxType = tilbehor.Hueæske || 'Standard';
    const selectedPremiumæske = tilbehor['Premium æske'] || '';
    const ballpointPenSelection = tilbehor.Huekuglepen || 'No';
    const silkPillowSelection = tilbehor.Silkepude || 'No';
    const badgesSelection = tilbehor['Ekstra korkarde'] || 'No';
    const selectedFlags = tilbehor.selectedFlags || [];
    const glovesSelection = tilbehor.Handsker || 'No';
    const largeBallpointPenSelection = tilbehor['Store kuglepen'] || 'No';
    const smartTagSelection = tilbehor['Smart Tag'] || 'No';
    const lightBallSelection = tilbehor.Lyskugle || 'No';
    const champagneGlassSelection = tilbehor['Luksus champagneglas'] || 'No';
    const whistleSelection = tilbehor.Fløjte || 'No';
    const trumpetSelection = tilbehor.Trompet || 'No';
    const bucketpinsSelection = tilbehor.Bucketpins || 'No';
    const extraKokardeText = tilbehor['Ekstra korkarde Text'] || '';

    const sendMessageToIframes = (msg) => {
        sendToActiveIframe(msg);
    };

    const sendWithCamera = (msg, cameraKey, cameraMsg) => {
        sendMessageToIframes(msg);
        if (cameraTriggers.current[cameraKey]) {
            sendMessageToIframes(cameraMsg);
        } else {
            cameraTriggers.current[cameraKey] = true;
        }
    };

    const updateTilbehor = (patch) => {
        onOptionChange('TILBEHØR', { ...tilbehor, ...patch });
    };

    const renderTextToCanvas = (text, canvasRef, messagePrefix) => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (!text || text.trim() === '') {
            canvas.width = 1;
            canvas.height = 1;
            ctx.clearRect(0, 0, 1, 1);
            const emptyData = canvas.toDataURL('image/png');
            sendMessageToIframes(messagePrefix + emptyData);
            return;
        }

        const isMobile = typeof window !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768);
        const fontSize = isMobile ? 75 : 150;
        const fontFamily = 'Arial';

        ctx.font = `${fontSize}px ${fontFamily}`;
        const textWidth = ctx.measureText(text).width;

        canvas.width = Math.min(textWidth + (isMobile ? 100 : 200), isMobile ? 1400 : 2800);
        canvas.height = isMobile ? 256 : 512;

        ctx.font = `${fontSize}px ${fontFamily}`;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.fillText(text, canvas.width / 2, canvas.height / 2);

        const dataUrl = canvas.toDataURL('image/png');
        canvas.width = 1;
        canvas.height = 1;

        sendMessageToIframes(`${messagePrefix}:${dataUrl}`);
    };

    const handleKorkardeTextChange = (text) => {
        updateTilbehor({ 'Ekstra korkarde Text': text });
        // Without this the error stays after typing and blocks every other step.
        setErrors(text.trim() || badgesSelection !== 'Yes' ? {} : { extraKokardeText: 'Ekstra korkarde tekst er påkrævet' });
        if (badgesSelection === 'Yes') {
            renderTextToCanvas(text, korkardeCanvasRef, 'KorkardeImage');
        }
    };

    const handleFlagSelection = (index, flagId) => {
        const newSelected = [...selectedFlags];
        if (flagId === '') {
            newSelected.splice(index);
        } else {
            const flag = programFlags.find(f => String(f.id) === String(flagId));
            if (flag) {
                newSelected[index] = flag;
            }
        }

        const limitedSelected = newSelected.slice(0, 2);

        updateTilbehor({
            selectedFlags: limitedSelected,
            'Flag 1': limitedSelected[0]?.name || '',
            'Flag 2': limitedSelected[1]?.name || '',
            'Flag 3': '',
        });

        if (newSelected.length > 0) {
            sendMessageToIframes(`Accessories LilleFlagText:${newSelected[0].name}`);
        } else {
            sendMessageToIframes('Accessories LilleFlagText:');
        }
    };

    const handleHatBoxTypeChange = (type) => {
        const tier = hueæskeToTier(type);
        const newTilbehor = getTilbehorForTier(tier, tilbehor);
        onOptionChange('TILBEHØR', newTilbehor);
        setErrors({});
        syncTilbehorToIframes(newTilbehor);
        sendWithCamera(
            `Accessories Hueæske:${type.toLowerCase()}`,
            'huea',
            'hueæske camera'
        );
    };

    const handlePremiumæskeChange = (type) => {
        updateTilbehor({ 'Premium æske': type });
        const postMessageValue = (type === 'Hvid kunstlæderæske' || type === 'Hvid læderæske')
            ? 'hvid læderæske'
            : type.toLowerCase();
        sendWithCamera(
            `Accessories Premiumæske:${postMessageValue}`,
            'premium',
            'premiumæske camera'
        );
    };

    const handleAccessoryToggle = (key, value, iframePrefix, cameraKey, cameraMsg) => {
        updateTilbehor({ [key]: value });
        sendWithCamera(
            `Accessories ${iframePrefix}:${value.toLowerCase()}`,
            cameraKey,
            cameraMsg
        );

        if (key === 'Ekstra korkarde') {
            if (value === 'Yes') {
                const newErrors = {};
                if (!extraKokardeText.trim()) {
                    newErrors.extraKokardeText = 'Ekstra korkarde tekst er påkrævet';
                }
                setErrors(newErrors);
                renderTextToCanvas(extraKokardeText, korkardeCanvasRef, 'KorkardeImage');
            } else {
                setErrors(prev => {
                    const { extraKokardeText: _, ...rest } = prev;
                    return rest;
                });
                renderTextToCanvas('', korkardeCanvasRef, 'KorkardeImage');
            }
        }
    };

    return (
        <>
            <div className="space-y-2 mt-8">
                <h3 className="text-2xl font-bold text-slate-900">TILBEHØR</h3>
            </div>

            <div className="space-y-4">
                <div>
                    <label className="text-sm font-semibold text-slate-700">Hueæske</label>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {selectedHatBoxType}
                        </span>
                        {((pakke === 'premium' && (selectedHatBoxType === 'Premium æske' || selectedHatBoxType === 'Luksus æske')) ||
                          (pakke === 'luksus' && selectedHatBoxType === 'Luksus æske')) && (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-amber-100 to-yellow-200 text-amber-800">
                                Inkluderet i pakken
                            </span>
                        )}
                    </div>
                </div>
                <div className="flex space-x-3 flex-wrap">
                    {hatBoxTypes.map((type) => (
                        <button
                            key={type}
                            type="button"
                            onClick={() => handleHatBoxTypeChange(type)}
                            className={`px-6 py-3 rounded-xl text-sm font-medium transition-all duration-200 m-1 ${selectedHatBoxType === type
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                }`}
                        >
                            {type}
                        </button>
                    ))}
                </div>
            </div>

            {selectedHatBoxType === 'Premium æske' && (
                <div className="space-y-4">
                    <div>
                        <label className="text-sm font-semibold text-slate-700">Premium æske</label>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {selectedPremiumæske === 'Hvid læderæske' ? 'Hvid kunstlæderæske' : selectedPremiumæske}
                            </span>
                        </div>
                    </div>
                    <div className="flex space-x-3 flex-wrap">
                        {premiumaske.map((type) => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => handlePremiumæskeChange(type)}
                                className={`px-6 py-3 rounded-xl text-sm font-medium transition-all duration-200 m-1 ${selectedPremiumæske === type || (type === 'Hvid kunstlæderæske' && selectedPremiumæske === 'Hvid læderæske')
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                    }`}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <AccessorySelector
                label="Huekuglepen"
                currentSelection={ballpointPenSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Huekuglepen', value, 'Huekuglepen', 'pen', 'pen camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Huekuglepen_${opt.value}`))}
            />
            <AccessorySelector
                label="Silkepude"
                currentSelection={silkPillowSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Silkepude', value, 'Silkepude', 'silke', 'silkepude camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Silkepude_${opt.value}`))}
            />
            <AccessorySelector
                label="Ekstra korkarde"
                currentSelection={badgesSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Ekstra korkarde', value, 'EkstraKorkarde', 'kork', 'ekstrakorkarde camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Ekstra korkarde_${opt.value}`))}
            />

            {badgesSelection === 'Yes' && (
                <div className="space-y-4">
                    <div>
                        <label className="text-sm font-semibold text-slate-700">Ekstra korkarde tekst</label>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            value={extraKokardeText}
                            onChange={(e) => handleKorkardeTextChange(e.target.value)}
                            placeholder="Fri tekst"
                            maxLength={26}
                            className={`w-full px-4 py-4 rounded-2xl border-2 transition-all duration-200 bg-white/80 backdrop-blur-sm text-slate-700 placeholder-slate-400 ${errors.extraKokardeText
                                ? 'border-red-500 focus:border-red-500 focus:ring-4 focus:ring-red-100'
                                : 'border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100'
                                }`}
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-4">
                            <div className={`w-2 h-2 rounded-full animate-pulse ${errors.extraKokardeText ? 'bg-red-500' : 'bg-blue-500'}`} />
                        </div>
                    </div>
                    {errors.extraKokardeText && (
                        <p className="text-sm text-red-600 font-medium">{errors.extraKokardeText}</p>
                    )}
                </div>
            )}

            <div className="space-y-6 pt-6 border-t border-slate-100">
                <div className="space-y-1">
                    <h4 className="text-lg font-bold text-slate-900">Små Flag Add-on</h4>
                    <p className="text-sm text-slate-500 italic">Vælg op til 2 flag</p>
                </div>

                {[0, 1].map((index) => {
                    if (index > 0 && !selectedFlags[index - 1]) return null;

                    const isFree = isPremium || (isLuksus && index === 0);

                    return (
                        <div key={index} className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="flex justify-between items-center">
                                <label className="text-sm font-semibold text-slate-700">Flag {index + 1}</label>
                                {!isFree && selectedFlags[index]?.price > 0 && (
                                    <span className="text-xs font-bold text-green-600">
                                        +{selectedFlags[index].price} DKK
                                    </span>
                                )}
                                {isFree && selectedFlags[index] && (
                                    <span className="text-xs font-bold text-blue-600">
                                        (Inkluderet)
                                    </span>
                                )}
                            </div>
                            <SearchableFlagSelect
                                selectedFlag={selectedFlags[index]}
                                programFlags={programFlags}
                                onSelectFlag={(flagId) => handleFlagSelection(index, flagId)}
                                placeholder="Vælg flag..."
                                isFree={isFree}
                                isPremium={isPremium}
                            />
                        </div>
                    );
                })}
            </div>

            <div className="pt-6">
                <AccessorySelector
                    label="Handsker"
                    currentSelection={glovesSelection}
                    onSelectionChange={(value) =>
                        handleAccessoryToggle('Handsker', value, 'Handsker', 'hand', 'handsker camera')
                    }
                    accessoryOptions={accessoryOptions.filter(opt => isVisible(`Handsker_${opt.value}`))}
                />
            </div>
            <AccessorySelector
                label="Store kuglepen"
                currentSelection={largeBallpointPenSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Store kuglepen', value, 'StoreKuglepen', 'store', 'storekuglepen camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Store kuglepen_${opt.value}`))}
            />
            <AccessorySelector
                label="Smart Tag"
                currentSelection={smartTagSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Smart Tag', value, 'SmartTag', 'smart', 'smarttag camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Smart Tag_${opt.value}`))}
            />
            <AccessorySelector
                label="Lyskugle"
                currentSelection={lightBallSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Lyskugle', value, 'Lyskugle', 'lys', 'lyskugle camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Lyskugle_${opt.value}`))}
            />
            <AccessorySelector
                label="Luksus champagneglas"
                currentSelection={champagneGlassSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Luksus champagneglas', value, 'LuksusChampagneglas', 'champ', 'luksuschampagneglas camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Luksus champagneglas_${opt.value}`))}
            />
            <AccessorySelector
                label="Fløjte"
                currentSelection={whistleSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Fløjte', value, 'Fløjte', 'floj', 'fløjte camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Fløjte_${opt.value}`))}
            />
            <AccessorySelector
                label="Trompet"
                currentSelection={trumpetSelection}
                onSelectionChange={(value) =>
                    handleAccessoryToggle('Trompet', value, 'Trompet', 'tromp', 'trompet camera')
                }
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Trompet_${opt.value}`))}
            />
            <AccessorySelector
                label="Bucketpins"
                currentSelection={bucketpinsSelection}
                onSelectionChange={(value) => {
                    updateTilbehor({ Bucketpins: value });
                    sendMessageToIframes(`Accessories Bucketpins:${value.toLowerCase()}`);
                    sendMessageToIframes('bucketpins camera');
                }}
                accessoryOptions={accessoryOptions.filter(opt => isVisible(`Bucketpins_${opt.value}`))}
            />
        </>
    );
};

export default Accessories;
