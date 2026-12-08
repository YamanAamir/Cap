import React, { useState, useEffect, useRef } from 'react';
import ForExtraCover from './ForExtraCover';
import { SwatchDropdownRow, PillGrid, ToggleTiles } from "./ui";

const ExtraCover = ({ selectedOptions = {}, onOptionChange, currentEmblem, program, priceReset, pakke, visibilityConfig = {} }) => {
    // Default value function
    const isVisible = (key) => visibilityConfig?.['EKSTRABETRÆK_' + key] !== false;
    const getDefaultExtraCoverOption = () => {
        return 'No'; // Default to not selecting extra cover
    };

    const cameraTriggers = useRef({});
    const [selectedExtraCoverOption, setSelectedExtraCoverOption] = useState(
        selectedOptions.Tilvælg || getDefaultExtraCoverOption()
    );

    useEffect(() => {
        if (selectedOptions?.Tilvælg && selectedOptions.Tilvælg !== selectedExtraCoverOption) {
            setSelectedExtraCoverOption(selectedOptions.Tilvælg);
        }
    }, [selectedOptions?.Tilvælg]);

    const theProgram = program;

    const extraCoverOptions = [
        { name: 'Yes', value: 'Yes', icon: '✔️' },
        { name: 'No', value: 'No', icon: '❌' },
    ].filter(opt => isVisible(`Tilvalg_${opt.value}`));

    let hatbandColorOptions = [
        { name: 'Hvid', value: '#ffffffff' },
        { name: 'Sort', value: '#000001' },
    ];
    if (pakke === 'basichue') {
        hatbandColorOptions = hatbandColorOptions.filter(opt => opt.name === 'Hvid');
    }

    const buttonMaterialMATTypes = ['Standard', 'Kantbånd', 'Flagbånd'];
    const buttonMaterialBLANKTypes = ['Ingen', 'Skolebroderi'];

    // Effect hook to propagate changes to parent component
    useEffect(() => {
        onOptionChange('Tilvælg', selectedExtraCoverOption);

        const message = `Tilvælg:${selectedExtraCoverOption.toLowerCase()}`
        if (!message) return;

        const sendMessageToIframes = (msg) => {
            ['preview-iframe', 'preview-iframe2'].forEach((id) => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(msg, "*");
                    if (cameraTriggers.current["extracover"]) {
                        iframe.contentWindow.postMessage("extracover camera", "*");
                    }
                }
            });
            cameraTriggers.current["extracover"] = true;
        };
        sendMessageToIframes(message);

        // If "No" is selected, clear all other EKSTRABETRÆK options
        if (selectedExtraCoverOption === 'No') {
            // Clear all EKSTRABETRÆK options except 'Tilvælg'
            const clearedOptions = {
                Tilvælg: 'No'
            };

            // Update parent with only the 'No' option
            Object.keys(selectedOptions).forEach(key => {
                if (key !== 'Tilvælg') {
                    onOptionChange(key, '');
                }
            });

            priceReset(true);
        } else if (selectedExtraCoverOption === 'Yes') {
            priceReset(false);
        }
    }, [selectedExtraCoverOption]);

    // Handler for when "No" is selected - clear all options
    const handleExtraCoverChange = (value) => {
        setSelectedExtraCoverOption(value);

        // If selecting "No", immediately clear local state for other options
        if (value === 'No') {
            // You can also clear any local state for other options here if needed
        }
    };

    // Reusable option selector component
    const OptionSelector = ({ label, currentSelection, onSelectionChange, options }) => (
        <div className={`mt-6 ${selectedExtraCoverOption == 'No' ? `pb-[130px]` : ''} `}>
            <ToggleTiles label={label} options={options} current={currentSelection} onPick={onSelectionChange} />
        </div>
    );

    const ColorSelector = ({ label, currentSelection, onSelectionChange, colorOptions }) => (
        <SwatchDropdownRow
            label={label}
            options={colorOptions}
            isSelected={(o) => o.name === currentSelection}
            onPick={(o) => onSelectionChange(o.name)}
            valueText={currentSelection}
        />
    );

    // Reusable type selector component
    const TypeSelector = ({ label, currentSelection, onSelectionChange, options }) => (
        <PillGrid label={label} options={options} current={currentSelection} onPick={onSelectionChange} />
    );

    return (
        <>
            <div className="space-y-2 mt-8">
                <h3 className="text-2xl font-bold text-slate-900">EKSTRA BETRÆK</h3>
            </div>

            {/* Extra Cover Selection */}
            <OptionSelector
                label="Tilvælg"
                currentSelection={selectedExtraCoverOption}
                onSelectionChange={handleExtraCoverChange}
                options={extraCoverOptions}
            />

            {selectedExtraCoverOption === "Yes" && (
                <div className=''>
                    <ForExtraCover
                        current={currentEmblem}
                        programNew={`${theProgram}`}
                        forOptionChange={onOptionChange}
                        selectedOptions={selectedOptions}
                        pakke={pakke}
                        visibilityConfig={visibilityConfig}
                    />
                </div>
            )}
        </>
    );
}

export default ExtraCover;