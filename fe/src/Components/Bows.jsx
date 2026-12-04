import React, { useState, useEffect, useRef } from 'react'

// signature
import Kurdistan from '../assets/Countries/kurdistan.webp';
import Iraq from '../assets/Countries/iraq.webp';
import Iran from '../assets/Countries/iran.webp';
import Somalia from '../assets/Countries/somalia.webp';
import Somaliland from '../assets/Countries/somaliland.webp';
import Palestine from '../assets/Countries/palestine.webp';
import Lebanon from '../assets/Countries/lebanon.webp';
import Afghanistan from '../assets/Countries/afghanistan.webp';
import Albania from '../assets/Countries/albania.webp';
import Serbia from '../assets/Countries/serbia.webp';
import Bosnia from '../assets/Countries/bosnia.webp';
import Denmark from '../assets/Countries/denmark.webp';
import Morocco from '../assets/Countries/morocco.webp';
import Pakistan from '../assets/Countries/pakistan.webp';
import Sweden from '../assets/Countries/sweden.webp';
import Turkey from '../assets/Countries/turkey.webp';
import Greenland from '../assets/Countries/greenland.png';
import Ghana from '../assets/Countries/ghana.webp';
import Tunisia from '../assets/Countries/tunisia.webp';
import StxSilver from '../assets/images/stx silv.webp';
import StxSilverDiamant from '../assets/images/stx silver diamant.webp';
import StxGoldDiamant from '../assets/images/Stx gold diamant.webp';
import StxGold from '../assets/images/stx gold.webp';
import AtomHtxGold from '../assets/images/Atom htx gold.webp';
import HtxGoldDiam from '../assets/images/Htx gold diam.webp';
import HtxGold from '../assets/images/Htx gold.webp';
import AtomHtxSilver from '../assets/images/atom htx silver.webp';
import HtxSilverDiamant from '../assets/images/Htx silver diament.webp';
import HtxSilver from '../assets/images/htx silver.webp';
import HfGoldDiamant from '../assets/images/hf gold diamant.webp';
import HfGold from '../assets/images/hf gold.webp';
import HhxGoldDiamant from '../assets/images/hhx gold diamant.webp';
import HhxGold from '../assets/images/hhx gold.webp';
import HhxSilverDiamant from '../assets/images/hhx silver diamant.webp';
import HhxSilver from '../assets/images/hhx silver.webp';
import HfSilverDiamant from '../assets/images/hf silver diamant.webp';
import HfSilver from '../assets/images/hf silver.webp';
import EuxSilverDiamant from '../assets/images/Eux silver diamant.webp';
import EuxSilver from '../assets/images/EUX silver.webp';
import EuxGoldDiamant from '../assets/images/Eux gold diamant.webp';
import EuxGold from '../assets/images/EUX gold.webp';
import EudSilver from '../assets/images/Eud silver.webp';
import EudGold from '../assets/images/eud gold.webp';
import HalvmoneSilver from '../assets/images/halvmane silv.webp';
import HalvmoneSilverSimli from '../assets/images/halvmane silver simli.webp';
import HalvmoneGoldSimli from '../assets/images/Halvmane gold simli.webp';
import HalvmoneGold from '../assets/images/Halvmane gold.webp';
import MerkurstavSilverDiamant from '../assets/images/merkurstav silv diamant.webp';
import MerkurstavSilver from '../assets/images/merkurstav silver.webp';
import MerkurstavGoldDiamant from '../assets/images/merkurstav gold diamant.webp';
import MerkurstavGold from '../assets/images/merkurstav gold.webp';

import GuxGold from '../assets/images/smykke_gux_gold.webp';
import GuxGoldDiamant from '../assets/images/smykke_gux_gold_diamant.webp';
import GuxSilver from '../assets/images/smykke_gux_silver.webp';
import GuxSilverDiamant from '../assets/images/smykke_gux_silver_diamant.webp';
import SmykkeStxGold from '../assets/images/smykke_stx_gold.webp';
import SmykkeStxGoldDiamant from '../assets/images/smykke_stx_gold_diamant.webp';
import SmykkeStxSilver from '../assets/images/smykke_stx_silver.webp';
import SmykkeStxSilverDiamant from '../assets/images/smykke_stx_silver_diamant.webp';
import SmykkeHtxGold from '../assets/images/smykke_htx_gold.webp';
import SmykkeHtxGoldDiamant from '../assets/images/smykke_htx_gold_diamant.webp';
import SmykkeHtxSilver from '../assets/images/smykke_htx_silver.webp';
import SmykkeHtxSilverDiamant from '../assets/images/smykke_htx_silver_diamant.webp';
import SmykkeHhxGold from '../assets/images/smykke_hhx_gold.webp';
import SmykkeHhxGoldDiamant from '../assets/images/smykke_hhx_gold_diamant.webp';
import SmykkeHhxSilver from '../assets/images/smykke_hhx_silver.webp';
import SmykkeHhxSilverDiamant from '../assets/images/smykke_hhx_silver_diamant.webp';
import SmykkeHfGold from '../assets/images/smykke_hf_gold.webp';
import SmykkeHfGoldDiamant from '../assets/images/smykke_hf_gold_diamant.webp';
import SmykkeHfSilver from '../assets/images/smykke_hf_silver.webp';
import SmykkeHfSilverDiamant from '../assets/images/smykke_hf_silver_diamant.webp';
import HjerteGuld from '../assets/images/hjerte guld.webp';
import HjerteSilv from '../assets/images/hjerte silv.webp';
import AhornbladGold from '../assets/images/Ahornblad gold.webp';
import AhornbladSilver from '../assets/images/ahornblad silver.webp';
import AnkerGold from '../assets/images/anker gold.webp';
import AnkerSilver from '../assets/images/anker silver.webp';
import AtomGold from '../assets/images/atom gold.webp';
import AtomSilver from '../assets/images/atom silver.webp';

import PulseGuld from '../assets/images/pulse_guld.png';
import PulseGuldSimli from '../assets/images/pulse_guld_simli.png';
import PulseSoelvSimli from '../assets/images/pulse_soelv_simli.png';
import PulseSoelv from '../assets/images/pulse_soelv.png';
import DnaGold from '../assets/images/dna gold.webp';
import DnaSilver from '../assets/images/dna silver.webp';
import ItSilver from '../assets/images/It silver.webp';
import ItGold from '../assets/images/It gold.webp';
import TeaterSilver from '../assets/images/teater silver.webp';
import TeaterGold from '../assets/images/Teater gold.webp';
import TwinSilver from '../assets/images/twin silver.webp';
import TwinGold from '../assets/images/twin gold.webp';
import NodeSilver from '../assets/images/Node silv.webp';
import NodeGold from '../assets/images/Node gold.webp';
import SportGold from '../assets/images/sport gold.webp';
import SportSilver from '../assets/images/sport silver.webp';
import PiSilver from '../assets/images/pi silver.webp';
import PilGold from '../assets/images/pil gold.webp';
import GlobusGold from '../assets/images/globus gold.webp';
import GlobusSilver from '../assets/images/globus silver.webp';
import LotusGold from '../assets/images/lotus gold.webp';
import LotusSilver from '../assets/images/lotus silver.webp';

import sosuassistentGold from '../assets/images/sosuassistent gold.webp';
import sosuassistentSilver from '../assets/images/sosuassistent silver.webp';
import sosuhjælperGold from '../assets/images/sosuhjalper gold.webp';
import sosuhjælperSilver from '../assets/images/sosuhjalper silver.webp';
import frisørGold from '../assets/images/frisor gold.webp';
import frisørSilver from '../assets/images/frisor silver.webp';
import KosmetologGuld from '../assets/images/Kosmetolog Guld.webp';
import KosmetologSølv from '../assets/images/Kosmetolog Sølv.webp';
import pædagogGold from '../assets/images/padagog gold.webp';
import pædagogSilver from '../assets/images/padagog silver.webp';
import pauGold from '../assets/images/pau gold.webp';
import pauSilver from '../assets/images/pau silver.webp';
import ernæringsassistenGold from '../assets/images/ernaringsassisten gold.webp';
import ernæringsassistenSilver from '../assets/images/ernaringsassisten silver.webp';
import stuGold from '../assets/images/stu gold.jpg';
import stuSilver from '../assets/images/stu silver.jpg';
import stuGoldDiamant from '../assets/images/stu gold diamant.jpg';
import stuSilverDiamant from '../assets/images/stu silver diamant.jpg';

// prestige
import JupiterGold from '../assets/images/Jupiter gold.webp';
import JupiterSilver from '../assets/images/Jupiter silv.webp';
import SaturnGold from '../assets/images/Saturn gold.webp';
import SaturnSilver from '../assets/images/saturn solv.webp';
import VenusGold from '../assets/images/venus gold.webp';
import VenusSilver from '../assets/images/venus silv.webp';
import MerkurGold from '../assets/images/merkur gold.webp';
import MerkurSilver from '../assets/images/merkur silv.webp';
import NeptunGold from '../assets/images/neptun gold.webp';
import NeptunSilver from '../assets/images/neptun silv.webp';

// Stjernetegn
import BullGold from '../assets/images/bull gold.webp';
import BullSilver from '../assets/images/bull silver.webp';
import IbSilver from '../assets/images/ib silver.webp';
import IbGold from '../assets/images/Ib gold.webp';
import IbGuldSimli from '../assets/images/IB Guld Simli.webp';
import IbSølvSimli from '../assets/images/IB Sølv Simli.webp';
import traktorGuld from '../assets/images/traktorGuld.jpg';
import traktorSolv from '../assets/images/traktorSolv.jpg';
import FKeyGold from '../assets/images/f key gold.webp';
import FKeySilver from '../assets/images/f key silver.webp';
import FiskenGold from '../assets/images/fisken gold.webp';
import FiskenSilver from '../assets/images/fisken silver.webp';
import JomfruenGold from '../assets/images/jomfruen gold.webp';
import JomfruenSilver from '../assets/images/jomfruen silver.webp';
import KrebsenGuld from '../assets/images/krebsen guld.webp';
import KrebsenSilver from '../assets/images/krebsen silver.webp';
import LionSilver from '../assets/images/lion silver.webp';
import LionGold from '../assets/images/lion gold.webp';
import ScorpioGold from '../assets/images/scorpio gold.webp';
import ScorpioSilver from '../assets/images/scorpio silver.webp';
import SkyttenSilver from '../assets/images/skytten silver.webp';
import SkyttenGold from '../assets/images/skytten gold.webp';
import VandmandGold from '../assets/images/vandmand gold.webp';
import VandmandSilv from '../assets/images/vandmand silv.webp';
import VadderenGold from '../assets/images/vadderen gold.webp';
import VagtenGold from '../assets/images/vagten gold.webp';
import StenbukGold from '../assets/images/stenbuk gold.webp';
import StenbukSilver from '../assets/images/stenbuk silver.webp';
import VadderenSilv from '../assets/images/vadderen silv.webp';
import VagtenSilver from '../assets/images/vagten silver.webp';

// rosent
import blackGold from '../assets/rosent/black gold.webp';
import blueGold from '../assets/rosent/gold blue.webp';
import redGold from '../assets/rosent/red gold.webp';
import blackSilv from '../assets/rosent/black silv.webp';
import blueSilv from '../assets/rosent/blue silv.webp';
import redSilve from '../assets/rosent/red silv.webp';
import kaalagold from '../assets/rosent/kaalagold.webp';
import laalgold from '../assets/rosent/laalgold.webp';
import kaalasilver from '../assets/rosent/kaalasilver.webp';
import laalsilver from '../assets/rosent/laalsilver.webp';
import lightbluesilver from '../assets/rosent/lightbluesilver.webp';
import lightbluegold from '../assets/rosent/lightbluegold.webp';
import purplegold from '../assets/rosent/purplegold.webp';
import purplesilver from '../assets/rosent/purplesilver.webp';





const Bows = ({ selectedOptions = {}, onOptionChange, program, visibilityConfig = {}, changeCurrentEmblem, pakke }) => {
    const cameraTriggers = useRef({});
    if (visibilityConfig?.["KOKARDE"] === false) return null; const getInitialColor = () => {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return { name: 'Royal blå', value: '#7F1D1D', img: blueGold };
            case 'htx':
                return { name: 'Navy blå', value: '#7F1D1D', img: blackGold };
            case 'stx':
                return { name: 'Bordeaux', value: '#7F1D1D', img: redSilve };
            case 'hf':
                return { name: 'Light blå', value: '#7F1D1D', img: lightbluegold };
            case 'eux':
                return { name: 'Rød', value: 'EudRed', img: laalsilver };
            case 'eud':
                return { name: 'Purple', value: '#DC26266', img: purplegold };
            case 'sosuassistent':
            case 'sosuhjælper':
            case 'frisør':
            case 'kosmetolog':
            case 'pau':
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return { name: 'Sort', value: 'SosuSort', img: kaalagold };
            case 'pædagog':
                return { name: 'Sort', value: 'PSort', img: kaalagold };
            case 'landmand':
                return { name: 'Sort', value: 'PSort', img: kaalagold };
            default:
                return { name: 'Rød', value: '#DC2626', img: laalgold };
        }
    };

    const getInitialEmblem = () => {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'htx':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'stx':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'hf':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'eud':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'eux':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'sosuassistent':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'sosuhjælper':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'frisør':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'pædagog':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'pau':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
            default:
                return { name: 'Guld', value: 'Guld', color: '#FCD34D' };
        }
    };

    const getInitialType = () => {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return 'Hjerte Guld';

            case 'htx':
                return 'Hjerte Guld';

            case 'stx':
                return 'Hjerte Guld';

            case 'hf':
                return 'Hjerte Guld';

            case 'eud':
                return 'Hjerte Guld';

            case 'eux':
                return 'Hjerte Guld';

            case 'sosuassistent':
                return 'Hjerte Guld';

            case 'sosuhjælper':
                return 'Hjerte Guld';

            case 'frisør':
                return 'Hjerte Guld';

            case 'landmand':
                return 'traktor Guld';

            case 'pædagog':
                return 'Hjerte Guld';

            case 'pau':
                return 'Hjerte Guld';

            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return 'Hjerte Guld';

            default:
                return 'Hjerte Guld';
        }
    };


    // FIXED: Proper default values
    const [selectedColor, setSelectedColor] = useState(
        selectedOptions['Roset farve'] || getInitialColor()
    );
    const [selectedPrestige, setSelectedPrestige] = useState(
        selectedOptions.Kokarde || 'Signature'
    );
    const [selectedEmblem, setSelectedEmblem] = useState(
        selectedOptions.Emblem || getInitialEmblem()
    );
    const [selectedType, setSelectedType] = useState(
        selectedOptions.Type || getInitialType()
    );

    // Flag section state
    const [selectedFlag, setSelectedFlag] = useState(selectedOptions.Flag || null);

    // Define dynamic first options based on program
    const getFirstGoldColor = () => {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return [{ name: 'Royal blå', value: '#7F1D1D', img: blueGold },
                { name: 'Rød', value: '#DC2626', img: laalgold },
                { name: 'Sort', value: '#1E3A8A', img: kaalagold },
                ];
            case 'htx':
                return [{ name: 'Navy blå', value: '#7F1D1D', img: blackGold },
                { name: 'Rød', value: '#DC2626', img: laalgold },
                { name: 'Sort', value: '#1E3A8A', img: kaalagold },
                ];
            case 'hf':
                return [{ name: 'Light blå', value: '#7F1D1D', img: lightbluegold },
                { name: 'Rød', value: '#DC2626', img: laalgold },
                { name: 'Sort', value: '#1E3A8A', img: kaalagold },
                ];
            case 'stx':
                return [{ name: 'Bordeaux', value: '#7F1D1D', img: redSilve },
                { name: 'Rød', value: '#DC2626', img: laalgold },
                { name: 'Sort', value: '#1E3A8A', img: kaalagold },
                ];
            case 'eux':
                return [
                    { name: 'Rød', value: 'EudRed', img: laalgold },
                    { name: 'Bordeaux', value: '#7F1D1DX', img: redGold },
                    { name: 'Royal blå', value: '#7F1D1DD', img: blueGold }


                ];
            case 'eud':
                return [
                    { name: 'Purple', value: '#DC26266', img: purplegold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },

                ];
            case 'sosuassistent':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'sosuhjælper':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'frisør':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'kosmetolog':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'pædagog':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'pau':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];


            case 'stu':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            case 'landmand':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalagold },
                    { name: 'Rød', value: '#DC2626', img: laalgold },
                ];
            default:
                return [{ name: 'Rød', value: '#DC2626', img: laalgold }];
        }
    };

    const getFirstSilverColor = () => {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return [{ name: 'Royal blå', value: '#7F1D1D', img: blueSilv },
                { name: 'Rød', value: '#DC2626', img: laalsilver },
                { name: 'Sort', value: '#1E3A8A', img: kaalasilver },
                ];
            case 'htx':
                return [{ name: 'Navy blå', value: '#7F1D1D', img: blackSilv },
                { name: 'Rød', value: '#DC2626', img: laalsilver },
                { name: 'Sort', value: '#1E3A8A', img: kaalasilver },
                ];
            case 'stx':
                return [{ name: 'Bordeaux', value: '#7F1D1D', img: redSilve },
                { name: 'Rød', value: '#DC2626', img: laalsilver },
                { name: 'Sort', value: '#1E3A8A', img: kaalasilver },
                ];
            case 'hf':
                return [{ name: 'Light blå', value: '#7F1D1D', img: lightbluesilver },
                { name: 'Rød', value: '#DC2626', img: laalsilver },
                { name: 'Sort', value: '#1E3A8A', img: kaalasilver },
                ];
            case 'eux':
                return [
                    { name: 'Rød', value: 'EudRed', img: laalsilver },
                    { name: 'Bordeaux', value: '#7F1D1DX', img: redSilve },
                    { name: 'Royal blå', value: '#7F1D1DD', img: blueSilv }

                ];
            case 'eud':
                return [
                    { name: 'Purple', value: '#DC26266', img: purplesilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },

                ];
            case 'sosuassistent':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'sosuhjælper':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'frisør':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'kosmetolog':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'pædagog':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'pau':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ]
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return [
                    { name: 'Sort', value: 'SosuSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'stu':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            case 'landmand':
                return [
                    { name: 'Sort', value: 'PSort', img: kaalasilver },
                    { name: 'Rød', value: '#DC2626', img: laalsilver },
                ];
            default:
                return [{ name: 'Rød', value: '#DC2626', img: laalgold }];

        }
    };
    const guldcolors =
        getFirstGoldColor();

    const sulvcolors =
        getFirstSilverColor();


    const emblemOptions = [
        { name: 'Guld', value: 'Guld', color: '#FCD34D' },
        { name: 'Sølv', value: 'Sølv', color: '#E5E7EB' }
    ];


    const getGoldEmblem = () => {
  let result = (function() {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return [
                    { name: 'HHX Guld Simli', icon: HhxGoldDiamant },
                    { name: 'HHX Guld', icon: HhxGold },
                    { name: 'IB Guld', icon: IbGold },
                    { name: 'IB Guld Simli', icon: IbGuldSimli },
                ];
            case 'htx':
                return [
                    { name: 'HTX Guld Simli', icon: HtxGoldDiam },
                    { name: 'HTX Guld', icon: HtxGold },
                    { name: 'Atom HTX Guld', icon: AtomHtxGold },
                ];
            case 'stx':
                return [
                    { name: 'STX Guld Simli', icon: StxGoldDiamant },
                    { name: 'STX Guld', icon: StxGold },
                    { name: 'IB Guld', icon: IbGold },
                    { name: 'IB Guld Simli', icon: IbGuldSimli },
                ];
            case 'hf':
                return [
                    { name: 'HF Guld Simli', icon: HfGoldDiamant },
                    { name: 'HF Guld', icon: HfGold },
                    { name: 'IB Guld', icon: IbGold },
                    { name: 'IB Guld Simli', icon: IbGuldSimli },
                ];
            case 'gux':
                return [
                    { name: 'GUX Smykke Simli Guld', icon: GuxGoldDiamant },
                    { name: 'GUX Smykke Guld', icon: GuxGold },
                ];
            case 'eud':
                return [
                    { name: 'EUD Guld', icon: EudGold }
                ];
            case 'eux':
                return [
                    { name: 'EUX Guld Simli', icon: EuxGoldDiamant },
                    { name: 'EUX Guld', icon: EuxGold }
                ];
            case 'sosuassistent':
                return [

                    { name: 'sosuassistent Guld', icon: sosuassistentGold }
                ];
            case 'sosuhjælper':
                return [
                    { name: 'sosuhjælper Guld', icon: sosuhjælperGold }
                ];
            case 'frisør':
                return [
                    { name: 'frisør Guld', icon: frisørGold }
                ];
            case 'kosmetolog':
                return [
                    { name: 'Kosmetolog Guld', icon: KosmetologGuld },
                ];
            case 'pædagog':
                return [
                    { name: 'pædagog Guld', icon: pædagogGold }
                ];
            case 'pau':
                return [
                    { name: 'pau Guld', icon: pauGold }
                ]
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return [
                    { name: 'ernæringsassistent Guld', icon: ernæringsassistenGold }
                ];
            case 'stu':
                return [
                    { name: 'STU Guld Simli', icon: stuGoldDiamant },
                    { name: 'STU Guld', icon: stuGold }
                ];
            case 'landmand':
                return [
                    { name: 'traktor Guld', icon: traktorGuld }
                ];
            default:
                return null;
        }
    })();
  return result;
};

const getSilverEmblem = () => {
  let result = (function() {
        switch (program?.toLowerCase()) {
            case 'hhx':
                return [
                    { name: 'HHX Sølv Simli', icon: HhxSilverDiamant },
                    { name: 'HHX Sølv', icon: HhxSilver },
                    { name: 'IB Sølv', icon: IbSilver },
                    { name: 'IB Sølv Simli', icon: IbSølvSimli },
                ];
            case 'htx':
                return [
                    { name: 'HTX Sølv Simli', icon: HtxSilverDiamant },
                    { name: 'HTX Sølv', icon: HtxSilver },
                    { name: 'Atom HTX Sølv', icon: AtomHtxSilver },
                ];
            case 'stx':
                return [
                    { name: 'STX Sølv Simli', icon: StxSilverDiamant },
                    { name: 'STX Sølv', icon: StxSilver },
                    { name: 'IB Sølv', icon: IbSilver },
                    { name: 'IB Sølv Simli', icon: IbSølvSimli },
                ];
            case 'hf':
                return [
                    { name: 'HF Sølv Simli', icon: HfSilverDiamant },
                    { name: 'HF Sølv', icon: HfSilver },
                    { name: 'IB Sølv', icon: IbSilver },
                    { name: 'IB Sølv Simli', icon: IbSølvSimli },
                ];
            case 'gux':
                return [
                    { name: 'GUX Smykke Simli Sølv', icon: GuxSilverDiamant },
                    { name: 'GUX Smykke Sølv', icon: GuxSilver },
                ];
            case 'eud':
                return [
                    { name: 'EUD Sølv', icon: EudSilver }
                ];
            case 'eux':
                return [
                    { name: 'EUX Sølv Simli', icon: EuxSilverDiamant },
                    { name: 'EUX Sølv', icon: EuxSilver }
                ];
            case 'sosuassistent':
                return [

                    { name: 'sosuassistent Sølv', icon: sosuassistentSilver }
                ];
            case 'sosuhjælper':
                return [
                    { name: 'sosuhjælper Sølv', icon: sosuhjælperSilver }
                ];
            case 'frisør':
                return [
                    { name: 'frisør Sølv', icon: frisørSilver }
                ];
            case 'kosmetolog':
                return [
                    { name: 'Kosmetolog Sølv', icon: KosmetologSølv },
                ];
            case 'pædagog':
                return [
                    { name: 'pædagog Sølv', icon: pædagogSilver }
                ];
            case 'pau':
                return [
                    { name: 'pau Sølv', icon: pauSilver }
                ]
            case 'ernæringsassistent':
            case 'ernæringsassisten':
                return [
                    { name: 'ernæringsassistent Sølv', icon: ernæringsassistenSilver }
                ];
            case 'stu':
                return [
                    { name: 'STU Sølv Simli', icon: stuSilverDiamant },
                    { name: 'STU Sølv', icon: stuSilver }
                ];
            case 'landmand':
                return [
                    { name: 'traktor Sølv', icon: traktorSolv }
                ];
            default:
                return null;
        }
    })();
  return result;
};

// Build full arrays with dynamic first option



    // Static flag list for the Flag section
    const staticFlags = [
        { name: 'Danmark', icon: Denmark },
        { name: 'Sweden', icon: Sweden },
        { name: 'Palæstina', icon: Palestine },
        { name: 'Tyrkiet', icon: Turkey },
        { name: 'Pakistan', icon: Pakistan },
        { name: 'Kurdistan', icon: Kurdistan },
        { name: 'Irak', icon: Iraq },
        { name: 'Iran', icon: Iran },
        { name: 'Somalia', icon: Somalia },
        { name: 'Somaliland', icon: Somaliland },
        { name: 'Libanon', icon: Lebanon },
        { name: 'Afghanistan', icon: Afghanistan },
        { name: 'Albanien', icon: Albania },
        { name: 'Serbien', icon: Serbia },
        { name: 'Bosnien', icon: Bosnia },
        { name: 'Marokko', icon: Morocco },
        { name: 'Grønland', icon: Greenland },
        { name: 'Ghana', icon: Ghana },
        { name: 'Tunisia', icon: Tunisia },
    ];

    const getProgramSpecificSmykke = (metal) => {
        const prog = program?.toLowerCase();
        const isGold = metal === 'Guld';
        if (isGold) {
            switch (prog) {
                case 'stx':
                    return [
                        { name: 'STX Smykke Simli Guld', icon: SmykkeStxGoldDiamant },
                        { name: 'STX Smykke Guld', icon: SmykkeStxGold },
                        { name: 'GUX Smykke Simli Guld', icon: GuxGoldDiamant },
                        { name: 'GUX Smykke Guld', icon: GuxGold },
                    ];
                case 'gux':
                    return [
                        { name: 'GUX Smykke Simli Guld', icon: GuxGoldDiamant },
                        { name: 'GUX Smykke Guld', icon: GuxGold },
                    ];
                case 'htx':
                    return [
                        { name: 'HTX Smykke Simli Guld', icon: SmykkeHtxGoldDiamant },
                        { name: 'HTX Smykke Guld', icon: SmykkeHtxGold },
                    ];
                case 'hhx':
                    return [
                        { name: 'HHX Smykke Simli Guld', icon: SmykkeHhxGoldDiamant },
                        { name: 'HHX Smykke Guld', icon: SmykkeHhxGold },
                    ];
                case 'hf':
                    return [
                        { name: 'HF Smykke Simli Guld', icon: SmykkeHfGoldDiamant },
                        { name: 'HF Smykke Guld', icon: SmykkeHfGold },
                    ];
                default:
                    return [];
            }
        } else {
            switch (prog) {
                case 'stx':
                    return [
                        { name: 'STX Smykke Simli Sølv', icon: SmykkeStxSilverDiamant },
                        { name: 'STX Smykke Sølv', icon: SmykkeStxSilver },
                        { name: 'GUX Smykke Simli Sølv', icon: GuxSilverDiamant },
                        { name: 'GUX Smykke Sølv', icon: GuxSilver },
                    ];
                case 'gux':
                    return [
                        { name: 'GUX Smykke Simli Sølv', icon: GuxSilverDiamant },
                        { name: 'GUX Smykke Sølv', icon: GuxSilver },
                    ];
                case 'htx':
                    return [
                        { name: 'HTX Smykke Simli Sølv', icon: SmykkeHtxSilverDiamant },
                        { name: 'HTX Smykke Sølv', icon: SmykkeHtxSilver },
                    ];
                case 'hhx':
                    return [
                        { name: 'HHX Smykke Simli Sølv', icon: SmykkeHhxSilverDiamant },
                        { name: 'HHX Smykke Sølv', icon: SmykkeHhxSilver },
                    ];
                case 'hf':
                    return [
                        { name: 'HF Smykke Simli Sølv', icon: SmykkeHfSilverDiamant },
                        { name: 'HF Smykke Sølv', icon: SmykkeHfSilver },
                    ];
                default:
                    return [];
            }
        }
    };

    const insertSmykkeAtPos3 = (emblems, smykke) => {
        const list = emblems || [];
        if (!smykke || smykke.length === 0) return list;
        return [...list.slice(0, 2), ...smykke, ...list.slice(2)];
    };

    // Define all options categorized by type and emblem
    const allTypeOptions = {
        Signature: {
            Guld: [
                ...insertSmykkeAtPos3(getGoldEmblem(), getProgramSpecificSmykke('Guld')),
                { name: 'Pulse Guld', icon: PulseGuld },
                { name: 'Pulse Simli Guld', icon: PulseGuldSimli },
                { name: 'F Key Guld', icon: FKeyGold },
                { name: 'DNA Guld', icon: DnaGold },
                { name: 'Pi Guld', icon: PilGold },
                { name: 'IT Guld', icon: ItGold },
                // { name: 'IB Guld', icon: IbGold },
                // { name: 'IB Guld Simli', icon: IbGuldSimli },
                { name: 'Halvmåne Guld', icon: HalvmoneGold },
                { name: 'Halvmåne Guld Simli', icon: HalvmoneGoldSimli },
                { name: 'Merkurstav Guld', icon: MerkurstavGold },
                { name: 'Merkurstav Guld Simli', icon: MerkurstavGoldDiamant },
                { name: 'Hjerte Guld', icon: HjerteGuld },
                //   { name: 'Hjerte Guld Simli', icon: HjerteGoldSimli },   
                { name: 'Atom Guld', icon: AtomGold },
                { name: 'Ahornblad Guld', icon: AhornbladGold },
                { name: 'Anker Guld', icon: AnkerGold },
                { name: 'Globus Guld', icon: GlobusGold },
                { name: 'Lotus Guld', icon: LotusGold },
                { name: 'Node Guld', icon: NodeGold },
                { name: 'Sport Guld', icon: SportGold },
                { name: 'Teater Guld', icon: TeaterGold },
            ].filter(Boolean).filter((item, index, self) => index === self.findIndex(t => t.name === item.name)),

            Sølv: [
                ...insertSmykkeAtPos3(getSilverEmblem(), getProgramSpecificSmykke('Sølv')),
                { name: 'Pulse Sølv', icon: PulseSoelv },
                { name: 'Pulse Simli Sølv', icon: PulseSoelvSimli },
                { name: 'F Key Sølv', icon: FKeySilver },
                { name: 'DNA Sølv', icon: DnaSilver },
                { name: 'Pi Sølv', icon: PiSilver },
                { name: 'IT Sølv', icon: ItSilver },
                // { name: 'IB Sølv', icon: IbSilver },
                // { name: 'IB Sølv Simli', icon: IbSølvSimli },
                { name: 'Halvmåne Sølv', icon: HalvmoneSilver },
                { name: 'Halvmåne Sølv Simli', icon: HalvmoneSilverSimli },
                { name: 'Merkurstav Sølv', icon: MerkurstavSilver },
                { name: 'Merkurstav Sølv Simli', icon: MerkurstavSilverDiamant },
                { name: 'Hjerte Sølv', icon: HjerteSilv },
                //   { name: 'Hjerte Sølv Simli', icon: HjerteSilverSimli },    
                { name: 'Atom Sølv', icon: AtomSilver },
                { name: 'Ahornblad Sølv', icon: AhornbladSilver },
                { name: 'Anker Sølv', icon: AnkerSilver },
                { name: 'Globus Sølv', icon: GlobusSilver },
                { name: 'Lotus Sølv', icon: LotusSilver },
                { name: 'Node Sølv', icon: NodeSilver },
                { name: 'Sport Sølv', icon: SportSilver },
                { name: 'Teater Sølv', icon: TeaterSilver },
            ].filter(Boolean).filter((item, index, self) => index === self.findIndex(t => t.name === item.name))
        },

        Prestige: {
            Guld: [
                { name: 'Diamant', icon: JupiterGold },
                { name: 'Onyx', icon: SaturnGold },
                { name: 'Perle', icon: VenusGold },
                { name: 'Nova', icon: MerkurGold },
                //   { name: 'Mars Rubin', icon: MarsGold },         
                { name: 'Safir', icon: NeptunGold },
            ].filter(Boolean),
            Sølv: [
                { name: 'Diamant', icon: JupiterSilver },
                { name: 'Onyx', icon: SaturnSilver },
                { name: 'Perle', icon: VenusSilver },
                { name: 'Nova', icon: MerkurSilver },
                //   { name: 'Mars Rubin', icon: MarsSilver },         
                { name: 'Safir', icon: NeptunSilver },
            ].filter(Boolean),
        },

        Stjernetegn: {
            Guld: [
                { name: 'Tyr Guld', icon: BullGold },
                { name: 'Fisk Guld', icon: FiskenGold },
                { name: 'Jomfru Guld', icon: JomfruenGold },
                { name: 'Krebs Guld', icon: KrebsenGuld },
                { name: 'Løve Guld', icon: LionGold },
                { name: 'Skorpion Guld', icon: ScorpioGold },
                { name: 'Skytte Guld', icon: SkyttenGold },
                { name: 'Stenbuk Guld', icon: StenbukGold },
                { name: 'Tvilling Guld', icon: TwinGold },
                { name: 'Vandmand Guld', icon: VandmandGold },
                { name: 'Vædder Guld', icon: VadderenGold },
                { name: 'Vægt Guld', icon: VagtenGold },
            ].filter(Boolean),
            Sølv: [
                { name: 'Tyr Sølv', icon: BullSilver },
                { name: 'Fisk Sølv', icon: FiskenSilver },
                { name: 'Jomfru Sølv', icon: JomfruenSilver },
                { name: 'Krebs Sølv', icon: KrebsenSilver },
                { name: 'Løve Sølv', icon: LionSilver },
                { name: 'Skorpion Sølv', icon: ScorpioSilver },
                { name: 'Skytte Sølv', icon: SkyttenSilver },
                { name: 'Stenbuk Sølv', icon: StenbukSilver },
                { name: 'Tvilling Sølv', icon: TwinSilver },
                { name: 'Vandmand Sølv', icon: VandmandSilv },
                { name: 'Vædder Sølv', icon: VadderenSilv },
                { name: 'Vægt Sølv', icon: VagtenSilver },
            ].filter(Boolean),
        }
    };


    // Get the current options based on selected prestige and emblem
    const currentTypeOptions = allTypeOptions[selectedPrestige]?.[selectedEmblem.name] || [];

    ////////////zeeeeeeeeeee///////////////////

    // Update parent when local state changes


    ////////////zeeeeeeeeeee///////////////////




    useEffect(() => {
        if (onOptionChange) {
            onOptionChange('Roset farve', selectedColor);
        }
    }, [selectedColor]);


    useEffect(() => {
        if (!selectedColor?.name) return;

        const colorMap = {
            'Royal blå': 'flowerRoyalBlue',
            'Navy blå': 'flowerNavyBlue',
            'Bordeaux': 'flowerMaroon',
            'Light blå': 'flowerSkyBlue',
            'Rød': 'flowerRed',
            'Purple': 'flowerPurple',
            'Sort': 'flowerBlack',
        };

        const message = colorMap[selectedColor.name];
        if (!message) return;

        const sendMessageToIframes = (msg) => {
            ['preview-iframe', 'preview-iframe2'].forEach((id) => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(msg, "*");
                }
            });
        };

        sendMessageToIframes(message);
        if (cameraTriggers.current["flower"]) {
            sendMessageToIframes("flower camera");
        } else {
            cameraTriggers.current["flower"] = true;
        }
    }, [selectedColor]);














    useEffect(() => {
        if (onOptionChange) {
            onOptionChange('Kokarde', selectedPrestige);
            if (selectedPrestige === 'Flag') {
                onOptionChange('Type', null);
                if (selectedFlag) {
                    onOptionChange('Flag', selectedFlag);
                }
            } else {
                onOptionChange('Flag', null);
                if (selectedType) {
                    onOptionChange('Type', selectedType);
                }
            }
        }
    }, [selectedPrestige]);


    useEffect(() => {
        const colorMap = {
            'Signature': 'StandardEmblem',
            'Prestige': 'PrestigeEmblem',
            'Stjernetegn': 'StjernetegnEmblem',
            // PlayCanvas: same pattern as other kokarde modes; must exist in viewer script
            'Flag': 'FlagEmblem',
        };

        const message = colorMap[selectedPrestige];
        if (!message) return;

        const sendMessageToIframes = (msg) => {
            ['preview-iframe', 'preview-iframe2'].forEach((id) => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(msg, "*");
                }
            });
        };

        sendMessageToIframes(message);
        if (cameraTriggers.current["emblem"]) {
            sendMessageToIframes("emblem camera");
        } else {
            cameraTriggers.current["emblem"] = true;
        }
    }, [selectedPrestige]);

    useEffect(() => {
        if (onOptionChange) {
            onOptionChange('Emblem', selectedEmblem);
        }
    }, [selectedEmblem]);

    useEffect(() => {
        const colorMap = {
            "Guld": "rosetfarveGold",
            "Sølv": "rosetfarveSilver"
        }

        const message = colorMap[selectedEmblem.value]
        if (!message) return;

        const sendMessageToIframes = (msg) => {
            ['preview-iframe', 'preview-iframe2'].forEach((id) => {
                const iframe = document.getElementById(id)
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(msg, '*')
                }
            })
        }

        sendMessageToIframes(message);
        const newEmblemMsg = (selectedEmblem.name === 'Guld' || selectedEmblem.value === 'Guld') ? 'gold new' : 'silver new';
        sendMessageToIframes(newEmblemMsg);
        if (cameraTriggers.current["rosetfarve"]) {
            sendMessageToIframes("rosetfarve camera");
        } else {
            cameraTriggers.current["rosetfarve"] = true;
        }
    }, [selectedEmblem]);

    useEffect(() => {
        if (onOptionChange) {
            if (selectedPrestige === 'Flag') {
                onOptionChange('Type', null);
            } else {
                onOptionChange('Type', selectedType);
                onOptionChange('Flag', null);
            }
        }
    }, [selectedType, selectedPrestige]);


    useEffect(() => {
        const mapEmblemForPostMessage = (typeStr) => {
            if (typeof typeStr !== 'string') return typeStr;
            if (typeStr === 'Pulse Guld') return 'Pulse Guld Guld';
            if (typeStr === 'Pulse Simli Guld') return 'Pulse Guld Simli Guld';
            if (typeStr === 'Pulse Sølv') return 'Pulse Sølv Sølv';
            if (typeStr === 'Pulse Simli Sølv') return 'Pulse Sølv Simli Sølv';

            const smykkeMatch = typeStr.match(/^(?:(Extra))?([A-Za-z]+)\s+Smykke\s+(Simli\s+)?(Guld|Sølv)$/);
            if (smykkeMatch) {
                const extra = smykkeMatch[1] ? 'Extra' : '';
                const prog = smykkeMatch[2];
                const isSimli = !!smykkeMatch[3];
                const metal = smykkeMatch[4];
                if (isSimli) {
                    return `${extra}${prog} Smykke ${metal} Simli ${metal}`;
                } else {
                    return `${extra}${prog} Smykke ${metal} ${metal}`;
                }
            }
            return typeStr;
        };

        const sendMessageToIframes = (msg) => {
            const finalMsg = mapEmblemForPostMessage(msg);
            ['preview-iframe', 'preview-iframe2'].forEach((id) => {
                const iframe = document.getElementById(id);
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage(finalMsg, "*");
                }
            });
        };

        // Country-flag mode: same string shape as Signature ("Teater Guld Guld") → "Kurdistan Guld"
        if (selectedPrestige === 'Flag') {
            if (!selectedFlag?.name) return;
            sendMessageToIframes(`${selectedFlag.name} ${selectedEmblem.value}`);
        } else {
            if (selectedType && (selectedType.startsWith('Pulse') || selectedType.includes(' New ') || selectedType.includes(' Smykke '))) {
                const isGold = selectedEmblem.name === 'Guld' || selectedEmblem.value === 'Guld';
                let typeName = selectedType;
                if (isGold && typeName.includes('Sølv')) {
                    typeName = typeName.replace(/\bSølv\b/g, 'Guld');
                } else if (!isGold && typeName.includes('Guld')) {
                    typeName = typeName.replace(/\bGuld\b/g, 'Sølv');
                }
                sendMessageToIframes(typeName);
            } else if (selectedType) {
                const isGold = selectedEmblem.name === 'Guld' || selectedEmblem.value === 'Guld';
                let typeName = selectedType;
                if (isGold && typeName.includes('Sølv')) {
                    typeName = typeName.replace(/\bSølv\b/g, 'Guld');
                } else if (!isGold && typeName.includes('Guld')) {
                    typeName = typeName.replace(/\bGuld\b/g, 'Sølv');
                }
                sendMessageToIframes(`${typeName} ${selectedEmblem.value}`);
            }
        }

        if (cameraTriggers.current["type"]) {
            sendMessageToIframes("type camera");
        } else {
            cameraTriggers.current["type"] = true;
        }
    }, [selectedType, selectedEmblem, selectedPrestige, selectedFlag]);

    // Update local state when props change
    useEffect(() => {
        if (selectedOptions.color) {
            setSelectedColor(selectedOptions.color);
        }
    }, [selectedOptions.color]);

    useEffect(() => {
        if (selectedOptions.bowType) {
            setSelectedPrestige(selectedOptions.bowType);
        }
    }, [selectedOptions.bowType]);

    useEffect(() => {
        if (selectedOptions.emblem) {
            setSelectedEmblem(selectedOptions.emblem);
            changeCurrentEmblem(selectedOptions.emblem)

        }
    }, [selectedOptions.emblem]);

    useEffect(() => {
        if (selectedOptions.country) {
            setSelectedType(selectedOptions.country);
        }
    }, [selectedOptions.country]);

    // Report flag changes to parent
    useEffect(() => {
        if (onOptionChange) {
            if (selectedPrestige === 'Flag') {
                onOptionChange('Flag', selectedFlag);
                onOptionChange('Type', null);
            } else {
                onOptionChange('Flag', null);
            }
        }
    }, [selectedFlag, selectedPrestige]);

    const handleFlagChange = (flag) => {
        const newFlag = selectedFlag?.name === flag.name ? null : flag;
        setSelectedFlag(newFlag);
        if (onOptionChange) {
            onOptionChange('Flag', newFlag);
            onOptionChange('Type', null);
        }
    };

    const handleColorChange = (color) => {
        setSelectedColor(color);
    };

    const getBaseName = (name) => {
        return name.replace(/\s*(Guld|Sølv|Solv|SA,lv)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
    };

    // Helper function to apply emblem suffix to base name
    const applyEmblemSuffix = (baseName, emblem) => {
        const suffix = emblem.name === 'Guld' ? 'Guld' : 'Sølv';
        return `${baseName} ${suffix}`;
    };
    const handlePrestigeChange = (type) => {
        const currentBaseName = getBaseName(selectedType);
        setSelectedPrestige(type);

        if (type === 'Flag') {
            if (onOptionChange) {
                onOptionChange('Type', null);
                if (selectedFlag) {
                    onOptionChange('Flag', selectedFlag);
                }
            }
            return;
        } else {
            if (onOptionChange) {
                onOptionChange('Flag', null);
            }
        }

        const newOptions = allTypeOptions[type]?.[selectedEmblem.name] || [];

        if (newOptions.length > 0) {
            // Try to find the same base name in new options, otherwise use first option
            const matchingOption = newOptions.find(option =>
                getBaseName(option.name) === currentBaseName
            );
            const newType = matchingOption ? matchingOption.name : newOptions[0].name;
            setSelectedType(newType);
            if (onOptionChange) {
                onOptionChange('Type', newType);
                onOptionChange('Flag', null);
            }
        }
    };

    const handleEmblemChange = (emblem) => {
        const currentBaseName = getBaseName(selectedType);
        setSelectedEmblem(emblem);
        changeCurrentEmblem(emblem);

        const newOptions = allTypeOptions[selectedPrestige]?.[emblem.name] || [];
        if (newOptions.length > 0) {
            // Try to find the same base name in new options
            const matchingOption = newOptions.find(option =>
                getBaseName(option.name) === currentBaseName
            );

            if (matchingOption) {
                setSelectedType(matchingOption.name);
            } else {
                // If exact match not found, use first option
                setSelectedType(newOptions[0].name);
            }
        }
    };

    // Helper function to extract base name (remove "Guld" and "Sølv" variants)

    const handleTypeChange = (typeName) => {
        setSelectedType(typeName);
    };

    const isVisible = (key) => visibilityConfig?.[`KOKARDE_${key}`] !== false;

    const filteredGuld = guldcolors.filter(c => isVisible(c.value) && isVisible(c.name));
    const filteredSulv = sulvcolors.filter(c => isVisible(c.value) && isVisible(c.name));
    const filteredEmblems = emblemOptions.filter(e => isVisible(e.value) && isVisible(e.name));
    const allPrestige = (['stu', 'landmand'].includes(program?.toLowerCase())) ? ['Signature', 'Prestige', 'Stjernetegn'] : ['Signature', 'Prestige', 'Stjernetegn', 'Flag'];
    const filteredPrestige = allPrestige.filter(p => isVisible(p));
    const filteredFlags = staticFlags.filter(f => isVisible(f.name));
    const filteredTypes = currentTypeOptions.filter(t => isVisible(t.name));

    return (
        <>
            <div className="mt-8">
                <h3 className="text-2xl font-bold text-slate-900">KOKARDE</h3>
            </div>
            <div className='text-sm font-semibold text-slate-700 mt-8   ' >Roset farve</div>

            {/* Color Selection */}
            {selectedEmblem.name === 'Guld' ? (
                <>
                    <div className="flex space-x-3 mt-6">
                        {filteredGuld.map((color) => (
                            <button
                                key={`${color.name}-${color.value}`}
                                onClick={() => handleColorChange(color)}
                                className={`w-12 h-12  rounded-xl border-2 flex justify-center items-center transition-all duration-200 hover:scale-110 ${selectedColor.value === color.value
                                    ? 'border-slate-800 ring-2 ring-slate-800 ring-offset-2'
                                    : 'border-slate-200 hover:border-slate-400'
                                    }`}
                            >
                                {color.img && (
                                    <img
                                        src={color.img}
                                        alt={color.name}
                                        className="w-8 h-8 flex flex-justify object-contain"
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                    <p className="text-sm mt-2 text-slate-700">Valgt: {selectedColor.name}</p>
                </>
            ) : (
                <>
                    <div className="flex space-x-3 mt-6">
                        {filteredSulv.map((color) => (
                            <button
                                key={color.value}
                                onClick={() => handleColorChange(color)}
                                className={`w-12 h-12 rounded-xl border-2 flex justify-center items-center transition-all duration-200 hover:scale-110 ${selectedColor.value === color.value
                                    ? 'border-slate-800 ring-2 ring-slate-800 ring-offset-2'
                                    : 'border-slate-200 hover:border-slate-400'
                                    }`}
                            >
                                {color.img && (
                                    <img
                                        src={color.img}
                                        alt={color.name}
                                        className="w-8 h-8 flex flex-justify object-contain"
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                    <p className="text-sm mt-2 text-slate-700">Valgt: {selectedColor.name}</p>
                </>
            )}

            {/* Emblem Selection */}
            <div className="mt-4">
                <span className="text-sm font-semibold text-slate-700">Kokarde Type</span>
                <div className="flex space-x-3 mt-6">
                    {filteredEmblems.map((emblem) => (
                        <button
                            key={emblem.value}
                            onClick={() => handleEmblemChange(emblem)}
                            className={`w-12 h-12 rounded-xl border-2 transition-all duration-200 hover:scale-110 ${selectedEmblem.value === emblem.value
                                ? 'border-slate-800 ring-2 ring-slate-800 ring-offset-2'
                                : 'border-slate-200 hover:border-slate-400'
                                }`}
                            style={{ backgroundColor: emblem.color }}
                        />
                    ))}
                </div>
                <p className="text-sm mt-2 text-slate-700">Valgt: {selectedEmblem.name}</p>
            </div>

            {/* Prestige Type */}
            <div className="space-y-4 mt-4">
                <div>
                    <label className="text-sm font-semibold text-slate-700">Emblem</label>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {selectedPrestige === 'Flag' ? (selectedFlag ? selectedFlag.name : 'Ingen flag valgt') : selectedPrestige}
                        </span>
                    </div>
                </div>
                <div className="flex space-x-3 flex-wrap gap-y-2">
                    {filteredPrestige.map((type) => (
                        <button
                            key={type}
                            onClick={() => handlePrestigeChange(type)}
                            className={`px-6 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${selectedPrestige === type
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                }`}
                        >
                            {type}
                        </button>
                    ))}
                </div>
            </div>

            {/* Type / Flag grid */}
            {selectedPrestige === 'Flag' ? (
                <div className="space-y-4 mt-4">
                    <div>
                        <label className="text-sm font-semibold text-slate-700">Flag</label>
                        <p className="text-sm mt-1 text-slate-700">
                            {selectedFlag ? `Valgt: ${selectedFlag.name}` : 'Ingen flag valgt'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {filteredFlags.map((flag, index) => (
                            <button
                                key={index}
                                onClick={() => handleFlagChange(flag)}
                                title={flag.name}
                                className={`w-15 h-15 border-2 rounded overflow-hidden hover:shadow-md
                                    transition-all duration-200 flex items-center justify-center ${selectedFlag?.name === flag.name
                                        ? 'border-blue-500 ring-2 ring-blue-200 ring-offset-2'
                                        : 'border-slate-200 hover:border-blue-300'
                                    }`}
                            >
                                <img src={flag.icon} className='w-40' alt={flag.name} />
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-4 mt-4">
                    <div>
                        <label className="text-sm font-semibold text-slate-700">Type</label>
                        <p className="text-sm mt-1 text-slate-700">Valgt: {selectedType}</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {filteredTypes.map((type, index) => (
                            <button
                                key={index}
                                onClick={() => handleTypeChange(type.name)}
                                className={`w-15 h-15 border-2 rounded overflow-hidden hover:shadow-md
                                    transition-all duration-200 flex items-center justify-center
                                    hover:from-red-100 hover:to-red-200 ${selectedType === type.name
                                        ? 'border-blue-500 ring-2 ring-blue-200 ring-offset-2'
                                        : 'border-slate-200 hover:border-blue-300'
                                    }`}
                            >
                                <img src={type.icon} className='w-40' alt={type.name} />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </>
    )
}

export default Bows;


