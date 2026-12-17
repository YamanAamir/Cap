const { isConfirmedPayment } = require('../services/paymentStatus');
const { queuePurchase, flushPurchases } = require('../services/purchaseAnalytics');
const prisma = require("../utils/prisma");
const { extractOrderField } = require('../utils/helpers');
const { translateFactoryValue } = require('../utils/factoryTranslations');
const nodemailer = require("nodemailer");
const Stripe = require("stripe");

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
const flatpayService = require("../services/flatpay.service");



const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

// const createEmailTransporter = () => {
//   return nodemailer.createTransport({
//     host: "smtp.gmail.com",
//     port: 587,
//     secure: false, // use TLS later
//     auth: {
//       user: process.env.EMAIL_USER,
//       pass: process.env.EMAIL_PASS, // must be an App Password
//     },
//   });
// };

const { getTransporter } = require("../utils/mailer");

const createEmailTransporter = () => {
  return getTransporter();
};







const workflowStatusChange = async (req, res) => {


  res.status(200).json({ message: 'aight', error: error.message });

}

const translateValue = (value) => {
  if (!value || value === '' || value === 'Ingen' || value === 'INGEN' || value === 'Nej' || value === 'NONE') {
    return 'Not Chosen';
  }

  const map = {
    // Materials
    'BOMULD': 'Cotton',
    'SATIN': 'Satin',
    'VELOUR': 'Velvet',
    'GLIMMER': 'Glitter',
    'SHIMMER': 'Shimmer',

    // Chin Strap
    'Mat': 'Matte',
    'Shiny': 'Shiny',
    'Sort/Sort': 'Black/Black',
    'Sort/Guld': 'Black/Gold',
    'Sølv/Sort': 'Silver/Black',
    'Guld': 'Gold',
    'Sølv': 'Silver',

    // Chin Strap Materials
    'Mat hagerem': 'Matte Leather Strap',
    'Blank hagerem': 'Shiny Leather Strap',
    'Blank kunstlæder hagerem': 'Shiny Faux Leather Strap',
    'Sort med sorteknuder': 'Black with black knots',
    'Sort hagerem med sorte knuder': 'Black Strap with Black Knots',
    'Sort hagerem med guld knuder': 'Black Strap with Gold Knots',
    'Sølv hagerem med sølvknuder': 'Silver Strap with Silver Knots',
    'Sølv hagerem med sort knuder': 'Silver Strap with Black Knots',
    'Guld hagerem med guld knuder': 'Gold Strap with Gold Knots',

    // Colors
    'Hvid': 'White',
    'Sort': 'Black',
    'Hvid med glimmer': 'White Glitter',
    'Sort med glimmer': 'Black Glitter',

    // Brim
    'Mat': 'Mat',
    'Shiny': 'Shiny',
    'Glimmer': 'Glimmer',
    'Shimmer': 'Shimmer',
    'Uden kant': 'Without Edge',
    'Med kant': 'With Edge',

    // Lining
    'Læder': 'Leather',
    'Kunstlæder': 'Artificial leather',
    'Ruskin': 'Ruskin Leather',
    'Alcantra': 'Alcantara',
    'Vegansk': 'Vegan',
    'Cognac': 'Cognac',
    'Viskose': 'Viscose',
    'Polyester': 'Polyester',
    'Satin': 'Satin',
    'Silk': 'Silk',
    'Brun': 'Brown',
    'Champagne': 'Champagne',
    'Rosa': 'Pink',

    // Flag Bands
    'International': 'International',
    'Frankrig-Spanien-Tyskland-UK-Danmark': 'France-Spain-Germany-UK-Denmark',
    'Usa-Kina-Danmark': 'USA-China-Denmark',

    // Extra
    'Ja': 'Yes',
    'Nej': 'No',
    'Standard': 'Standard',

    // Top Embroidery
    'Top broderi 1': 'Top Embroidery 1',
    'Top broderi 2': 'Top Embroidery 2',
    'Top broderi 3': 'Top Embroidery 3',
    'Top broderi 4': 'Top Embroidery 4',
    'Top broderi 5': 'Top Embroidery 5',
    'Top broderi 6': 'Top Embroidery 6',
    'Top broderi 7': 'Top Embroidery 7',
    'Top broderi': 'Top Embroidery',
  };

  return map[value] || value;
};

const RAW_PASSTHROUGH_FIELDS = new Set([
  'orderId', 'orderNumber', 'orderDate', 'createdAt', 'updatedAt',
  'customerId', 'customerName', 'customerEmail', 'customerPhone',
  'customerAddress', 'customerCity', 'customerPostalCode',
  'customerDeliveryCountry', 'schoolName',
  'totalPrice', 'currency', 'packageName',
  'status', 'paymentStatus', 'paymentIntentId', 'discountCode', 'discountAmount',
  'options.SKYGGE.Laserengravering',
  'options.BETRÆK.Stjerner farve', 'Stjerner farve',
  'options.EKSTRABETRÆK.Stjerner farve', 'Ekstrabetræk Stjerner farve',
  'options.BRODERI.Top broderi farve', 'Top broderi farve', 'options.BRODERI.Top broderifarve', 'Top broderifarve',
  'options.EKSTRABETRÆK.Extra Top broderi farve', 'Extra Top broderi farve', 'options.EKSTRABETRÆK.Extra Top broderifarve', 'options.EKSTRABETRÆK.Top broderi farve', 'Ekstrabetræk Top broderi farve', 'Ekstrabetræk Top broderifarve',
  'options.BRODERI.Navne broderi', 'Navne broderi',
  'options.UDDANNELSESBÅND.Broderi foran', 'Broderi foran',
  'options.BRODERI.Skolebroderi', 'Skolebroderi',
  'options.EKSTRABETRÆK.Skolebroderi', 'Ekstrabetræk Skolebroderi',
  'options.EKSTRABETRÆK.Skolebroderi text', 'options.EKSTRABETRÆK.Skolebroderi Text',
  'Ekstrabetræk Skolebroderi text', 'Ekstrabetræk Skolebroderi Text',
  'Extra Cover School Embroidery Text', 'EXTRA SCHOOL EMBROIDERY TEXT',
  'options.SKYGGE.Skyggegravering Line 1', 'Skyggegravering Line 1', 'Line 1',
  'options.SKYGGE.Skyggegravering Line 2', 'Skyggegravering Line 2', 'Line 2',
  'options.SKYGGE.Skyggegravering Line 3', 'Skyggegravering Line 3', 'Line 3'
]);

const factoryOrderEmail = async (orderData, columnsConfig = null) => {
  const {
    customerDetails = {},
    selectedOptions = {},
    totalPrice,
    currency,
    orderNumber,
    orderDate,
    packageName,
    program,
    email
  } = orderData;

  let columns = columnsConfig;
  if (!columns) {
    try {
      columns = await prisma.excelColumnConfig.findMany({
        where: { isVisible: true },
        orderBy: { sortOrder: 'asc' }
      });
    } catch (err) {
      console.error("Error fetching excelColumnConfig for factory email:", err);
      columns = [];
    }
  }

  const formattedDate = orderDate
    ? (orderDate instanceof Date ? orderDate.toLocaleDateString() : new Date(orderDate).toLocaleDateString())
    : new Date().toLocaleDateString();

  const getCategoryForField = (col) => {
    const key = (col.fieldKey || '').toLowerCase();
    const label = (col.headerLabel || '').toLowerCase();

    if (key.includes('ekstrabetræk') || key.includes('extra') || label.includes('ekstrabetræk') || label.includes('extra cover') || label.includes('extra ')) {
      return 'EXTRA COVER';
    }
    if (key.includes('uddannelsesbånd') || label.includes('uddannelsesbånd') || label.includes('educational') || key.includes('hagerem') || key.includes('huebånd') || key.includes('knap farve')) {
      return 'EDUCATIONAL BAND';
    }
    if (key.includes('kokarde') || label.includes('kokarde') || label.includes('cockade') || key.includes('roset') || key.includes('emblem')) {
      return 'COCKADE';
    }
    if (key.includes('betræk') || label.includes('betræk') || label.includes('cover') || key.includes('kantbånd') || key.includes('topkant') || key.includes('stjerner')) {
      return 'CAP COVER';
    }
    if (key.includes('foer') || label.includes('foer') || label.includes('lining') || key.includes('satin') || key.includes('silke') || key.includes('svederem') || key.includes('sløjfe')) {
      return 'CAP LINING';
    }
    if (key.includes('skygge') || label.includes('skygge') || label.includes('brim') || label.includes('visor') || key.includes('engravering')) {
      return 'BRIM';
    }
    if (key.includes('broderi') || label.includes('broderi') || label.includes('embroidery')) {
      return 'EMBROIDERY';
    }
    if (key.includes('tilbehør') || label.includes('tilbehør') || label.includes('accessories') || key.includes('fløjte') || key.includes('pin') || key.includes('handsker') || key.includes('æske') || key.includes('kuglepen')) {
      return 'ACCESSORIES';
    }
    if (key.includes('størrelse') || label.includes('størrelse') || label.includes('size') || key.includes('millimeter')) {
      return 'CAP SIZE';
    }
    return null;
  };

  const sectionsMap = {};

  if (columns && columns.length > 0) {
    for (const col of columns) {
      let val = extractOrderField(orderData, col.fieldKey);
      if (col.fieldKey === 'program' && typeof val === 'string') {
        val = translateFactoryValue(val);
      } else if (!RAW_PASSTHROUGH_FIELDS.has(col.fieldKey) && val !== null && val !== undefined) {
        val = translateFactoryValue(val);
      } else if (val === null || val === undefined || val === '') {
        val = 'Not Chosen';
      }

      if (typeof val === 'boolean') {
        val = val ? 'Yes' : 'No';
      }

      const headerLabel = translateFactoryValue(col.headerLabel || col.fieldKey);
      const category = getCategoryForField(col);

      if (category) {
        if (!sectionsMap[category]) {
          sectionsMap[category] = [];
        }
        sectionsMap[category].push({
          label: headerLabel,
          value: val
        });
      }
    }
  } else {
    Object.entries(selectedOptions).forEach(([catKey, catValue]) => {
      const categoryName = translateFactoryValue(catKey).toUpperCase();
      if (typeof catValue === 'object' && catValue !== null) {
        sectionsMap[categoryName] = Object.entries(catValue).map(([subKey, subVal]) => {
          let valueToUse = subVal;
          if (subKey.toLowerCase().includes('laserengravering')) {
            const line1 = String(catValue['Skyggegravering Line 1'] || catValue['skyggegravering line 1'] || catValue.line1 || '').trim();
            const line2 = String(catValue['Skyggegravering Line 2'] || catValue['skyggegravering line 2'] || catValue.line2 || '').trim();
            const line3 = String(catValue['Skyggegravering Line 3'] || catValue['skyggegravering line 3'] || catValue.line3 || '').trim();
            const isValidLine = (str) => {
              const s = str.toLowerCase();
              return s !== '' && s !== 'x' && s !== 'none' && s !== 'ingen' && s !== 'nej' && s !== 'no';
            };
            const rawLaser = String(subVal || '').trim().toLowerCase();
            if (rawLaser === 'yes' || rawLaser === 'ja' || rawLaser === 'true' || isValidLine(line1) || isValidLine(line2) || isValidLine(line3)) {
              valueToUse = 'Yes';
            } else {
              valueToUse = 'No';
            }
          }
          const isPassthrough = RAW_PASSTHROUGH_FIELDS.has(subKey) ||
            RAW_PASSTHROUGH_FIELDS.has(`${catKey}.${subKey}`) ||
            RAW_PASSTHROUGH_FIELDS.has(`options.${catKey}.${subKey}`);
          return {
            label: translateFactoryValue(subKey),
            value: isPassthrough ? (valueToUse || 'Not Chosen') : (translateFactoryValue(valueToUse) || 'Not Chosen')
          };
        });
      }
    });
  }

  let sectionsHtml = '';
  let textSections = '';

  const sectionKeys = Object.keys(sectionsMap).sort();
  for (const catKey of sectionKeys) {
    const items = sectionsMap[catKey];
    if (!items || items.length === 0) continue;

    sectionsHtml += `
      <tr>
        <td style="padding-bottom:25px;">
          <table width="100%" border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size:18px; font-weight:bold; color:#333333; padding-bottom:15px;">${catKey}</td>
            </tr>
            <tr>
              <td style="background-color:#f7f8f7; padding:20px;">
                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                  ${items.map((item, idx) => `
                    <tr>
                      <td style="${idx === items.length - 1 ? 'padding-top:10px;' : 'border-bottom:1px solid #cdcdcd; padding:10px 0;'}">
                        <div style="font-size:14px; text-transform:uppercase; margin-bottom:5px;">${item.label}</div>
                        <div style="font-size:16px;">${item.value}</div>
                      </td>
                    </tr>
                  `).join('')}
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `;

    textSections += `\n=== ${catKey} ===\n` + items.map(item => `${item.label}: ${item.value}`).join('\n') + '\n';
  }

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Factory Order - Studentlife</title>
  <!--[if mso]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style>
    @media only screen and (max-width: 600px) {
      table[class="container"] { width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, sans-serif; color:#333333; line-height:1.4;">

  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
    <tr>
      <td align="center">
        <table width="700" border="0" cellpadding="0" cellspacing="0" class="container" style="max-width:700px; width:100%;">
          <tr>
            <td style="padding:0 20px;">

              <!-- Customer Order Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Customer Order Information:</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Order Created:</strong> ${formattedDate}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Order No:</strong> ${orderNumber}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Customer Name:</strong> ${customerDetails.firstName || ''} ${customerDetails.lastName || ''}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Email:</strong> ${email || customerDetails.email || 'Not Provided'}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Phone:</strong> ${customerDetails.phone || 'Not Provided'}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>School Name:</strong> ${customerDetails.Skolenavn || customerDetails.schoolName || 'Not Provided'}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Deliver to school:</strong> ${customerDetails.deliverToSchool ? "Yes" : "No"}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px; color:#d97706;"><strong>Delivery Type:</strong> ${customerDetails.deliveryType === 'express' ? "EKSPRES (3 UGER)" : "Normal"}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:8px;"><strong>Program:</strong> ${translateFactoryValue(program || 'Standard')}</td></tr>
              </table>

              <!-- Order Details Header -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background-color:#ffffff; padding:15px 0 15px 0; font-weight:bold; font-size:18px; color:#333333;">Order Details</td>
                </tr>
              </table>

              <!-- Package Summary -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fbfbfb; margin-bottom:20px;">
                <tr>
                  <td style="padding:20px; border:1px solid #e5e7eb;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:18px; color:#333333;">${packageName || 'Cap Package'}</td></tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Main Content Area -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:30px 25px; margin-bottom:30px;">
                ${sectionsHtml}
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

</body>
</html>
  `;

  const text = `
Customer Order Information
====================================================

Order Created: ${formattedDate}
Order #${orderNumber} — ${customerDetails.firstName || ''} ${customerDetails.lastName || ''}
School Name: ${customerDetails.Skolenavn || customerDetails.schoolName || 'Not Specified'}
Deliver To school: ${customerDetails.deliverToSchool ? "Yes" : "No"}
Delivery Type: ${customerDetails.deliveryType === 'express' ? "EKSPRES (3 UGER)" : "Normal"}
Program: ${translateFactoryValue(program || 'Standard')}

Order Details
------------------------------
Package: ${packageName || 'Cap Package'}

${textSections}
  `;

  return {
    subject: `FACTORY ORDER – #${orderNumber} (${customerDetails.firstName || ''} ${customerDetails.lastName || ''})`,
    html,
    text
  };
};

const capOrderEmail = (orderData) => {
  const {
    customerDetails,
    selectedOptions,
    totalPrice,
    currency,
    orderNumber,
    orderDate,
    packageName,
    program,
    email,
    installmentDetails
  } = orderData;

  const shippingPrices = {
    "Denmark": 79,
    "Grønland": 348,
  };
  const country = customerDetails?.country || "Denmark";
  const handlingFee = customerDetails?.country === 'Grønland' ? 348 : shippingPrices[country] || 79;
  const orderSum = (parseFloat(totalPrice) + handlingFee).toFixed(2);

  const hideSelectorsPrograms = [
    'sosuassistent',
    'sosuhjælper',
    'frisør',
    'kosmetolog',
    'pædagog',
    'pau',
    'ernæringsassistent',
    'ernæringsassisten'
  ];

  const shouldHideSelectors = hideSelectorsPrograms.includes(program?.toLowerCase());

  const leveringstid = new Date(orderDate);
  leveringstid.setMonth(leveringstid.getMonth() + 3);

  const dayNumber = leveringstid.getDate();
  const monthNumber = leveringstid.getMonth() + 1;
  const year = leveringstid.getFullYear();


  const currentOrderDate = new Date(orderDate);

  const currentDayNumber = currentOrderDate.getDate();
  const currentMonthNumber = currentOrderDate.getMonth() + 1;
  const currentYear = currentOrderDate.getFullYear();

  // Enhanced formatOptions to handle different value structures
  const formatOptions = (options) => {
    return Object.entries(options)
      .map(([key, value]) => {
        // Skip if value is empty, null, or false
        if (!value || value === '' || value === null || value === false) {
          return '';
        }

        // Handle nested objects with name/value properties
        if (typeof value === 'object' && value !== null) {
          // If it's an object with name property (like Roset farve)
          if (value.name) {
            return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(key)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(value.name)}</td></tr>`;
          }
          // If it's an object with multiple properties, format each one
          return Object.entries(value)
            .map(([subKey, subValue]) => {
              if (subValue && subValue !== '' && subValue !== null && subValue !== false) {
                return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(subKey)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(subValue)}</td></tr>`;
              }
              return '';
            })
            .join('');
        }

        // Handle simple values
        return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(key)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(value)}</td></tr>`;
      })
      .join('');
  };

  const formatLabel = (label) => {
    const labelMap = {
      'firstName': 'Fornavn',
      'lastName': 'Efternavn',
      'email': 'E-mail',
      'phone': 'Telefon',
      'Skolenavn': 'Skolenavn',
      'address': 'Adresse',
      'city': 'By',
      'postalCode': 'Postnummer',
      'country': 'Land',
      'notes': 'Bemærkninger',
      'deliverToSchool': 'Leveres til skole',
      'KOKARDE': 'KOKARDE',
      'Roset farve': 'Roset farve',
      'Kokarde': 'Kokarde',
      'Emblem': 'Emblem',
      'Type': 'Type',
      'TILBEHØR': 'TILBEHØR',
      'Hueæske': 'Hueæske',
      'Premium æske': 'Premium æske',
      'Huekuglepen': 'Huekuglepen',
      'Silkepude': 'Silkepude',
      'Ekstra korkarde': 'Ekstra korkarde',
      'Ekstra korkarde Text': 'Ekstra korkarde tekst',
      'Handsker': 'Handsker',
      'Stor kuglepen': 'Stor kuglepen',
      'Store kuglepen': 'Store kuglepen',
      'Smart Tag': 'Smart Tag',
      'Lyskugle': 'Lyskugle',
      'Luksus champagneglas': 'Luksus champagneglas',
      'Fløjte': 'Fløjte',
      'Trompet': 'Trompet',
      'Bucketpins': 'Bucketpins',
      'STØRRELSE': 'STØRRELSE',
      'Vælg størrelse': 'Vælg størrelse',
      'Millimeter tilpasningssæt': 'Millimeter tilpasningssæt',
      'UDDANNELSESBÅND': 'UDDANNELSESBÅND',
      'Huebånd': 'Huebånd',
      'Materiale': 'Materiale',
      'Hagerem': 'Hagerem',
      'Hagerem Materiale': 'Hagerem Materiale',
      'Broderi farve': 'Broderi farve',
      'Knap farve': 'Knap farve',
      'år': 'år',
      'BRODERI': 'BRODERI',
      'Broderifarve': 'Broderifarve',
      'Skolebroderi farve': 'Skolebroderi farve',
      'Ingen': 'Ingen',
      'BETRÆK': 'BETRÆK',
      'Farve': 'Farve',
      'Topkant': 'Topkant',
      'Kantbånd': 'Kantbånd',
      'Stjerner': 'Stjerner',
      'SKYGGE': 'SKYGGE',
      'Skyggebånd': 'Skyggebånd',
      'FOER': 'FOER',
      'Svederem': 'Svederem',
      'Sløjfe': 'Sløjfe',
      'Foer': 'Foer',
      'SatinType': 'Satin Type',
      'SilkeType': 'Silke Type',
      'EKSTRABETRÆK': 'EKSTRABETRÆK',
      'Tilvælg': 'Tilvælg'
    };
    return labelMap[label] || label;
  };

  const formatValue = (value) => {
    if (typeof value === 'object' && value !== null) {
      // Prefer showing "name" if it exists
      if (value.name) return value.name;
      if (value.value) return value.value;
      return JSON.stringify(value); // fallback
    }
    if (typeof value === 'boolean') {
      return value ? 'Ja' : 'Nej';
    }
    if (value === '') {
      return 'Ikke angivet';
    }
    if (value === 'No') return 'Nej';
    if (value === 'Yes') return 'Ja';
    if (value === 'Standard') return 'Standard';
    if (value === 'NONE') return 'NONE';
    if (value === 'INGEN') return 'INGEN';
    if (value === false) return 'Nej';
    if (value === true) return 'Ja';
    return value;
  };

  const programColorMap = {
    STX: 'Bordeaux',
    HTX: 'Navy Blue',
    HHX: 'Royal Blue',
    HF: 'Light Blue',
    EUX: 'Grey',
    EUD: 'Purple',
    sosuassistent: 'Purple',
    sosuhjælper: 'Light Purple',
    frisør: 'Light Pink',
    kosmetolog: 'Pink',
    pædagog: 'Dark Purple',
    pau: 'Orange',
    ernæringsassistent: 'Yellow',
    ernæringsassisten: 'Yellow'
  };
  const programColor = programColorMap[program] || program;

  let instDetails = installmentDetails;
  if (typeof instDetails === 'string') {
    try { instDetails = JSON.parse(instDetails); } catch (e) { instDetails = null; }
  }

  const isInstallment = !!instDetails && Array.isArray(instDetails.installments) && instDetails.installments.length > 0;
  const downPayment = isInstallment ? parseFloat(instDetails.downPayment || instDetails.installments[0]?.amount || 399) : 0;
  let totalPaidAmount = 0;
  if (isInstallment) {
    instDetails.installments.forEach((inst, idx) => {
      if (inst.status === 'Paid' || idx === 0) {
        totalPaidAmount += parseFloat(inst.amount || 0);
      }
    });
  }
  const remainingInstallmentBalance = Math.max(0, parseFloat(totalPrice) - totalPaidAmount);

  const installmentScheduleRowsHtml = isInstallment ? instDetails.installments.map((inst, idx) => {
    const isPaid = inst.status === 'Paid' || idx === 0;
    const badge = isPaid
      ? '<span style="color:#166534; font-weight:bold; background:#dcfce7; padding:2px 6px; border-radius:4px; font-size:11px;">✓ Betalt i dag</span>'
      : '<span style="color:#854d0e; font-weight:bold; background:#fef9c3; padding:2px 6px; border-radius:4px; font-size:11px;">Afventer</span>';
    const dueStr = inst.dueDate ? new Date(inst.dueDate).toLocaleDateString('da-DK') : '-';
    return `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:6px 8px; color:#111827; font-weight:600;">${inst.label || (idx + 1) + '. rate'}</td>
        <td style="padding:6px 8px; color:#4b5563;">${dueStr}</td>
        <td style="padding:6px 8px; text-align:right; font-weight:bold; color:#111827;">${inst.amount} DKK</td>
        <td style="padding:6px 8px; text-align:right;">${badge}</td>
      </tr>
    `;
  }).join('') : '';

  const html = `

<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ordrebekræftelse - Studentlife</title>
  <!--[if mso]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style>
    @media only screen and (max-width: 600px) {
      table[class="container"] { width: 100% !important; }
      td[class="mobile-padding"] { padding: 20px 15px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, sans-serif; color:#333333; line-height:1.4;">

    <div style="text-align: center; padding: 20px 5px;">
        <img src="https://studenterhue.studentlife.dk/studentlife/image/landing/email.png" alt="Studentlife" style="max-width: 100%; height: auto;">
    </div>

    <table width="100%" border="0" cellpadding="0" cellspacing="0">
        <tr>
            <td style="height:10px; font-size:0; line-height:0;">&nbsp;</td>
        </tr>
    </table>

  <!-- Full-width wrapper -->
  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
    <tr>
      <td align="center">
        <!-- Fixed-width container (700px) -->
        <table width="700" border="0" cellpadding="0" cellspacing="0" class="container" style="max-width:700px; width:100%;">
          <tr>
            <td style="padding:0 20px;">

              <!-- Premium Quality Banner -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border-top:1px solid #e5e7eb;">
                <tr>
                  <td align="center" style="padding:15px 0;">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:16px; font-weight:bold; color:#111827; padding:0 15px;">✓ Premium kvalitet</td>
                        <td style="font-size:16px; font-weight:bold; color:#111827; padding:0 15px;">✓ Personligt design</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Greeting Section -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:15px;">Kære: ${customerDetails.firstName} ${customerDetails.lastName},</td></tr>
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:15px;">Tak for din bestilling hos Studentlife.</td></tr>
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:15px;">${isInstallment ? `Din bestilling med ordrenummer: ${orderNumber} er bekræftet (1. rate / udbetaling på ${downPayment} DKK er betalt).` : `Din bestilling med ordre nummer: ${orderNumber} er nu betalt.`}</td></tr>
                <tr><td style="font-size:16px; padding-bottom:15px;">Husk at tjekke alle detaljer er korrekte, herunder også leveringstid ${dayNumber}/${monthNumber}/${year}, skolens logo samt skolebroderi.</td></tr>
                <tr><td style="font-size:16px; padding-bottom:15px;">Vi håber at du kommer til at elske din studenterhue.</td></tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Order Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:21px; font-weight:bold; padding-bottom:15px; color:#333333;">Din ordre oplysninger:</td>
                </tr>
                <tr>
                  <td style="font-size:16px; padding-bottom:15px;">Ordren er oprettet: ${currentDayNumber}/${currentMonthNumber}/${currentYear}</td>
                </tr>
                <tr>
                  <td style="background-color:#f2f3f2; padding:15px; font-weight:bold; font-size:15px; text-align:center;">Order nr: ${orderNumber}</td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Payment Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:30px 25px;">
                <tr>
                  <td style="font-size:19px; font-weight:bold; padding-bottom:15px;">Betalingsoplysninger</td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Betalingsmetode:</td></tr>
                      <tr><td style="font-size:16px;">${isInstallment ? `Delbetaling / Rater (${downPayment} DKK betalt i dag)` : 'Fuld betaling'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Oplysninger om betaleren</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.firstName} ${customerDetails.lastName}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">E-mail:</td></tr>
                      <tr><td style="font-size:16px;">${email || customerDetails.email || 'Not Provided'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Telefon:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.phone || 'Not Provided'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Adresse:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.address}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Postnummer og by:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.postalCode} ${customerDetails.city}</td></tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Delivery Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:30px 25px; margin-bottom:20px;">
                <tr>
                  <td style="font-size:19px; font-weight:bold; padding-bottom:15px;">Leveringsoplysninger</td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.firstName} ${customerDetails.lastName}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Adresse:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.address}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Postnummer og by:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.postalCode} ${customerDetails.city}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Skole navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.Skolenavn}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">levering til skolen:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.deliverToSchool ? "Ja" : "Nej"}</td></tr>
                    </table>
                  </td>
                </tr>
                ${customerDetails.notes ? `
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Ordrebemærkninger:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.notes}</td></tr>
                    </table>
                  </td>
                </tr>
                ` : ''}
              </table>

              <!-- Order Details Header -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff; padding:30px 20px 10px 20px;">
                <tr>
                  <td style="font-weight:bold; font-size:18px;">Ordre detaljer</td>
                </tr>
              </table>

              <!-- Package Summary -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fbfbfb;">
                <tr>
                  <td style="padding:30px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:18px; padding-bottom:10px;">${packageName}</td></tr>
                      <tr>
                        <td style="font-size:16px;">
                          <span style="font-weight:bold; margin-right:5px;">Pris:</span>
                          <span>${totalPrice} DKK</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Product Details Area -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:40px 30px;">

                <!-- Kokarde -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Kokarde</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Roset farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE['Roset farve'].name}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kokarde type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Kokarde}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Emblem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Emblem type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE?.Kokarde === 'Flag' ? (selectedOptions.KOKARDE?.Flag?.name || selectedOptions.KOKARDE?.Flag || selectedOptions.KOKARDE?.Type || 'Ikke valgt') : (selectedOptions.KOKARDE?.Type?.name || selectedOptions.KOKARDE?.Type || 'Ikke valgt')}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Uddannelsesbånd -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Uddannelsesbånd</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Huebånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Huebånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Materiale</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Materiale}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Hagerem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Hagerem}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Broderi foran (Conditional) -->
                ${!selectedOptions.UDDANNELSESBÅND["Broderi foran"] ? `` : `
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Broderi foran</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Tekst maks. 20 tegn</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND["Broderi foran"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND["Broderi farve"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`}

                <!-- Broderi Bagpå -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Broderi Bagpå</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            ${!selectedOptions.BRODERI || !selectedOptions.BRODERI["Navne broderi"] ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Navnebroderi (Tekst) maks. 26</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI["Navne broderi"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI?.Broderifarve || 'Ikke valgt'}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ${!selectedOptions.BRODERI || !selectedOptions.BRODERI.Skolebroderi ? '' : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi (Tekst) maks. 35</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI.Skolebroderi}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI?.['Skolebroderi farve'] || 'Ikke valgt'}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Knap Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND['Knap farve']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">År</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.år}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Skygge -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Skygge</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Type}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.SKYGGE.Type === 'Glimmer' ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Materiale</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Materiale}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skyggebånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Skyggebånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 1</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 1"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 1"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 2</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 2"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 2"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 3</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 3"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 3"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>


                <!-- Størrelse -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Størrelse</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Vælg størrelse (Size)</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.STØRRELSE["Vælg størrelse"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Millimeter tilpasningssæt</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.STØRRELSE["Millimeter tilpasningssæt"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Betræk -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Betræk</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Topkant</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Topkant === 'NONE' || selectedOptions.BETRÆK.Topkant === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Topkant}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${!shouldHideSelectors ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kantbånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Kantbånd === 'NONE' || selectedOptions.BETRÆK.Kantbånd === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Kantbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Stjerner === 'NONE' || selectedOptions.BETRÆK.Stjerner === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Stjerner}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.BETRÆK.Stjerner === "INGEN" ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flagbånd</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.BETRÆK.Flagbånd ? 'Fravalgt' : selectedOptions.BETRÆK.Flagbånd == 'Nej' ? 'Fravalgt' : selectedOptions.BETRÆK.Flagbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Foer -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Foer</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Svederem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Svederem}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Sløjfe</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Sløjfe}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Forring</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Foer}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${!selectedOptions.FOER || !selectedOptions.FOER['Satin Type'] ? '' : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Satin Color</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.FOER['Satin Type'] ? 'Ikke valgt' : selectedOptions.FOER['Satin Type']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ${!selectedOptions.FOER || !selectedOptions.FOER['Silk Type'] ? '' : `
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Silk Color</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.FOER['Silk Type'] ? 'Ikke valgt' : selectedOptions.FOER['Silk Type']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Extra Cover -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Ekstra betræk</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Tilvælg</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Tilvælg === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.EKSTRABETRÆK.Tilvælg === 'Ja' ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Topkant</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Topkant === 'NONE' || selectedOptions.EKSTRABETRÆK.Topkant === 'None' ? 'Ingen' : selectedOptions.EKSTRABETRÆK.Topkant}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${!shouldHideSelectors ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kantbånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Kantbånd === 'NONE' || selectedOptions.EKSTRABETRÆK.Kantbånd === 'None' ? 'Ingen' : selectedOptions.EKSTRABETRÆK.Kantbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flagbånd</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.EKSTRABETRÆK.Flagbånd ? 'Fravalgt' : selectedOptions.EKSTRABETRÆK.Flagbånd == 'Nej' ? 'Fravalgt' : selectedOptions.EKSTRABETRÆK.Flagbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Stjerner === 'NONE' || selectedOptions.BETRÆK.Stjerner === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Stjerner}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.BETRÆK.Stjerner === "INGEN" ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ` : ''}
                            ${!(selectedOptions.EKSTRABETRÆK?.Skolebroderi || selectedOptions.BRODERI?.Skolebroderi) ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK?.Skolebroderi || selectedOptions.BRODERI?.Skolebroderi}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK?.['Skolebroderi farve'] || selectedOptions.BRODERI?.['Skolebroderi farve']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Tilbehør -->
                <tr>
                  <td style="padding-top:20px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Tilbehør</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Hueæske</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Hueæske}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.TILBEHØR['Premium æske'] ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Premium æske</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Premium æske']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ` : ''}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Huekuglepen</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Huekuglepen === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Silkepude</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Silkepude === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Ekstra Kokarde</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Ekstra korkarde'] === 'Fravalgt' ? 'Fravalgt' : selectedOptions.TILBEHØR['Ekstra korkarde Text']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Handsker</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Handsker === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stor kuglepen</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR["Store kuglepen"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Smarttag</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR["Smart Tag"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.TILBEHØR['Flag 1'] ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flag 1</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Flag 1']}</td></tr>
                                </table>
                              </td>
                            </tr>` : ''}
                            ${selectedOptions.TILBEHØR['Flag 2'] ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flag 2</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Flag 2']}</td></tr>
                                </table>
                              </td>
                            </tr>` : ''}
                            ${selectedOptions.TILBEHØR['Flag 3'] ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flag 3</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Flag 3']}</td></tr>
                                </table>
                              </td>
                            </tr>` : ''}
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Fløjte</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Fløjte === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Lyskugle</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Lyskugle === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Luksus champagneglas</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Luksus champagneglas'] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Trompet</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Trompet === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Bucketpins</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Bucketpins === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

              </table>

             <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Footer Total -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:20px;">
                <tr>
                  <td>
                    <div style="font-size:18px; font-weight:bold; margin-bottom:5px;">Total: ${totalPrice} DKK</div>
                    <div style="font-size:14px; text-transform:uppercase; margin-bottom:5px;">Inklusiv moms</div>
                    <hr style="border:none; border-top:1px solid #cdcdcd; margin:15px 0;">
                    <div style="font-size:14px; text-transform:uppercase; margin-bottom:5px;">SUM: ${totalPrice} DKK</div>
                    <div style="font-size:14px; text-transform:uppercase; margin-bottom:5px;">LEVERING: ${handlingFee} DKK</div>
                    <div style="font-size:14px; text-transform:uppercase; margin-bottom:5px;">MOMS: ${(totalPrice * 0.20).toFixed(2)} DKK</div>

                    ${isInstallment ? `
                    <hr style="border:none; border-top:1px solid #cdcdcd; margin:15px 0;">
                    <div style="font-size:15px; font-weight:bold; color:#111827; margin-bottom:8px;">BETALINGSPLAN (DELBETALING)</div>
                    <table width="100%" border="0" cellpadding="6" cellspacing="0" style="background:#ffffff; border-radius:6px; border:1px solid #e5e7eb; margin-bottom:12px; font-size:13px; border-collapse:collapse;">
                      <thead>
                        <tr style="background:#f9fafb; border-bottom:1px solid #e5e7eb; font-weight:bold; color:#4b5563;">
                          <th align="left" style="padding:6px 8px;">Rate</th>
                          <th align="right" style="padding:6px 8px;">Beløb</th>
                          <th align="right" style="padding:6px 8px;">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${installmentScheduleRowsHtml}
                      </tbody>
                    </table>
                    <div style="font-size:14px; color:#166534; font-weight:bold; margin-bottom:4px;">
                      ✓ Betalt i dag (1. rate): ${downPayment} DKK
                    </div>
                    <div style="font-size:14px; color:#b45309; font-weight:bold;">
                      Resterende beløb til betaling: ${remainingInstallmentBalance.toFixed(2)} DKK
                    </div>
                    ` : ''}
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Signature -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="border-top:1px solid #cdcdcd;">
                <tr>
                  <td style="font-size:14px; padding-top:15px;">
                    <p style="margin:0 0 10px 0;">Er du i tvivl om noget? Kundeservice altid klar, hvis du har brug for hjælp.</p>
                    <p style="margin:0 0 10px 0;">Vi ønsker dig en dejlig dag,</p>
                    <p style="margin:0;">Studentlife 😊</p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

</body>
</html>
`;

  // Enhanced text version formatting
  const text = `
PREMIUM KVALITET & PERSONLIGT DESIGN
=====================================

Kære ${customerDetails.firstName} ${customerDetails.lastName},

Tak for din bestilling hos Studentlife.

Din bestilling med ordrenummer: ${orderNumber} er nu betalt.
Husk at tjekke, at alle detaljer er korrekte, herunder leveringstid (3 måneder fra bestilling, medmindre det er ekspres), skolens logo samt skolebroderi.

Vi håber, at du kommer til at elske din studenterhue.


ORDREOPLYSNINGER
-----------------
Ordren er oprettet: ${new Date(orderDate).toLocaleString('da-DK')}
Ordrenummer: ${orderNumber}


BETALINGSINFORMATION
---------------------
Navn: ${customerDetails.firstName} ${customerDetails.lastName}
Adresse: ${customerDetails.address}
Post & By: ${customerDetails.postalCode} ${customerDetails.city}


LEVERINGSINFORMATION
---------------------
Navn: ${customerDetails.firstName} ${customerDetails.lastName}
Adresse: ${customerDetails.address}
Post & By: ${customerDetails.postalCode} ${customerDetails.city}
Skole navn:: ${customerDetails.Skolenavn}
levering til skolen: ${customerDetails.deliverToSchool ? "Ja" : "Nej"}
${customerDetails.notes ? `Leveringsnote: ${customerDetails.notes}` : ''}


ORDRE DETALJER
---------------
${selectedOptions?.pakke?.name ? `Valgt pakke: ${selectedOptions.pakke.name}` : ''}
${selectedOptions?.pakke?.price ? `Pris: ${selectedOptions.pakke.price} DKK` : ''}

Information om huen:
--------------------
${Object.entries(selectedOptions)
      .map(([category, options]) => {
        const hasOptions = Object.values(options).some(val =>
          val && val !== '' && val !== null && val !== false &&
          !(typeof val === 'object' && Object.keys(val).length === 0)
        );
        if (!hasOptions) return '';

        const optionsText = Object.entries(options)
          .map(([key, value]) => {
            if (!value || value === '' || value === null || value === false) return '';

            if (typeof value === 'object' && value !== null) {
              if (value.name) {
                return `${formatLabel(key)}: ${formatValue(value.name)}`;
              }
              return Object.entries(value)
                .map(([subKey, subValue]) => {
                  if (subValue && subValue !== '' && subValue !== null && subValue !== false) {
                    return `${formatLabel(subKey)}: ${formatValue(subValue)}`;
                  }
                  return '';
                })
                .filter(Boolean)
                .join('\n');
            }
            return `${formatLabel(key)}: ${formatValue(value)}`;
          })
          .filter(Boolean)
          .join('\n');

        return `${formatLabel(category).toUpperCase()}\n${optionsText}\n`;
      })
      .filter(Boolean)
      .join('\n')}


TOTAL
------
Total: ${totalPrice} ${currency}
Inklusiv moms
SUM: ${totalPrice} DKK
LEVERING: ${handlingFee} DKK
MOMS: 20% af totalbeløbet


Tak for din ordre ❤️
Vi behandler den snarest og kontakter dig, hvis vi har brug for yderligere oplysninger.
`;


  return {
    subject: `Tak for din bestilling hos Studentlife`,
    html,
    text
  };
};
const capOrderAdminEmail = (orderData) => {
  const {
    customerDetails,
    selectedOptions,
    totalPrice,
    currency,
    orderNumber,
    orderDate,
    packageName,
    program,
    email,
    installmentDetails
  } = orderData;

  const shippingPrices = {
    "Denmark": 79,
    "Grønland": 348,
  };
  const country = customerDetails?.country || "Denmark";
  const handlingFee = customerDetails?.country === 'Grønland' ? 348 : shippingPrices[country] || 79;
  const orderSum = (parseFloat(totalPrice) + handlingFee).toFixed(2);

  const hideSelectorsPrograms = [
    'sosuassistent',
    'sosuhjælper',
    'frisør',
    'kosmetolog',
    'pædagog',
    'pau',
    'ernæringsassistent',
    'ernæringsassisten'
  ];

  const shouldHideSelectors = hideSelectorsPrograms.includes(program?.toLowerCase());

  // Enhanced formatOptions to handle different value structures
  const formatOptions = (options) => {
    return Object.entries(options)
      .map(([key, value]) => {
        // Skip if value is empty, null, or false
        if (!value || value === '' || value === null || value === false) {
          return '';
        }

        // Handle nested objects with name/value properties
        if (typeof value === 'object' && value !== null) {
          // If it's an object with name property (like Roset farve)
          if (value.name) {
            return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(key)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(value.name)}</td></tr>`;
          }
          // If it's an object with multiple properties, format each one
          return Object.entries(value)
            .map(([subKey, subValue]) => {
              if (subValue && subValue !== '' && subValue !== null && subValue !== false) {
                return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(subKey)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(subValue)}</td></tr>`;
              }
              return '';
            })
            .join('');
        }

        // Handle simple values
        return `<tr><td style="padding: 4px 8px; border-bottom: 1px solid #eee;">${formatLabel(key)}:</td><td style="padding: 4px 8px; border-bottom: 1px solid #eee; font-weight: bold;">${formatValue(value)}</td></tr>`;
      })
      .join('');
  };

  const formatLabel = (label) => {
    const labelMap = {
      'firstName': 'Fornavn',
      'lastName': 'Efternavn',
      'email': 'E-mail',
      'phone': 'Telefon',
      'Skolenavn': 'Skolenavn',
      'address': 'Adresse',
      'city': 'By',
      'postalCode': 'Postnummer',
      'country': 'Land',
      'notes': 'Bemærkninger',
      'deliverToSchool': 'Leveres til skole',
      'KOKARDE': 'KOKARDE',
      'Roset farve': 'Roset farve',
      'Kokarde': 'Kokarde',
      'Emblem': 'Emblem',
      'Type': 'Type',
      'TILBEHØR': 'TILBEHØR',
      'Hueæske': 'Hueæske',
      'Premium æske': 'Premium æske',
      'Huekuglepen': 'Huekuglepen',
      'Silkepude': 'Silkepude',
      'Ekstra korkarde': 'Ekstra korkarde',
      'Ekstra korkarde Text': 'Ekstra korkarde tekst',
      'Handsker': 'Handsker',
      'Stor kuglepen': 'Stor kuglepen',
      'Store kuglepen': 'Store kuglepen',
      'Smart Tag': 'Smart Tag',
      'Lyskugle': 'Lyskugle',
      'Luksus champagneglas': 'Luksus champagneglas',
      'Fløjte': 'Fløjte',
      'Trompet': 'Trompet',
      'Bucketpins': 'Bucketpins',
      'STØRRELSE': 'STØRRELSE',
      'Vælg størrelse': 'Vælg størrelse',
      'Millimeter tilpasningssæt': 'Millimeter tilpasningssæt',
      'UDDANNELSESBÅND': 'UDDANNELSESBÅND',
      'Huebånd': 'Huebånd',
      'Materiale': 'Materiale',
      'Hagerem': 'Hagerem',
      'Hagerem Materiale': 'Hagerem Materiale',
      'Broderi farve': 'Broderi farve',
      'Knap farve': 'Knap farve',
      'år': 'år',
      'BRODERI': 'BRODERI',
      'Broderifarve': 'Broderifarve',
      'Skolebroderi farve': 'Skolebroderi farve',
      'Ingen': 'Ingen',
      'BETRÆK': 'BETRÆK',
      'Farve': 'Farve',
      'Topkant': 'Topkant',
      'Kantbånd': 'Kantbånd',
      'Stjerner': 'Stjerner',
      'SKYGGE': 'SKYGGE',
      'Skyggebånd': 'Skyggebånd',
      'FOER': 'FOER',
      'Svederem': 'Svederem',
      'Sløjfe': 'Sløjfe',
      'Foer': 'Foer',
      'SatinType': 'Satin Type',
      'SilkeType': 'Silke Type',
      'EKSTRABETRÆK': 'EKSTRABETRÆK',
      'Tilvælg': 'Tilvælg'
    };
    return labelMap[label] || label;
  };

  const formatValue = (value) => {
    if (typeof value === 'object' && value !== null) {
      // Prefer showing "name" if it exists
      if (value.name) return value.name;
      if (value.value) return value.value;
      return JSON.stringify(value); // fallback
    }
    if (typeof value === 'boolean') {
      return value ? 'Ja' : 'Nej';
    }
    if (value === '') {
      return 'Ikke angivet';
    }
    if (value === 'No') return 'Nej';
    if (value === 'Yes') return 'Ja';
    if (value === 'Standard') return 'Standard';
    if (value === 'NONE') return 'NONE';
    if (value === 'INGEN') return 'INGEN';
    if (value === false) return 'Nej';
    if (value === true) return 'Ja';
    return value;
  };

  let instDetails = installmentDetails;
  if (typeof instDetails === 'string') {
    try { instDetails = JSON.parse(instDetails); } catch (e) { instDetails = null; }
  }

  const isInstallment = !!instDetails && Array.isArray(instDetails.installments) && instDetails.installments.length > 0;
  const downPayment = isInstallment ? parseFloat(instDetails.downPayment || instDetails.installments[0]?.amount || 399) : 0;
  let totalPaidAmount = 0;
  if (isInstallment) {
    instDetails.installments.forEach((inst, idx) => {
      if (inst.status === 'Paid' || idx === 0) {
        totalPaidAmount += parseFloat(inst.amount || 0);
      }
    });
  }
  const remainingInstallmentBalance = Math.max(0, parseFloat(totalPrice) - totalPaidAmount);

  const installmentScheduleRowsHtml = isInstallment ? instDetails.installments.map((inst, idx) => {
    const isPaid = inst.status === 'Paid' || idx === 0;
    const badge = isPaid
      ? '<span style="color:#166534; font-weight:bold; background:#dcfce7; padding:2px 6px; border-radius:4px; font-size:11px;">✓ Betalt i dag</span>'
      : '<span style="color:#854d0e; font-weight:bold; background:#fef9c3; padding:2px 6px; border-radius:4px; font-size:11px;">Afventer</span>';
    const dueStr = inst.dueDate ? new Date(inst.dueDate).toLocaleDateString('da-DK') : '-';
    return `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:6px 8px; color:#111827; font-weight:600;">${inst.label || (idx + 1) + '. rate'}</td>
        <td style="padding:6px 8px; color:#4b5563;">${dueStr}</td>
        <td style="padding:6px 8px; text-align:right; font-weight:bold; color:#111827;">${inst.amount} DKK</td>
        <td style="padding:6px 8px; text-align:right;">${badge}</td>
      </tr>
    `;
  }).join('') : '';

  const html = `
<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ordrebekræftelse - Studentlife</title>
  <!--[if mso]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style>
    @media only screen and (max-width: 600px) {
      table[class="container"] { width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, sans-serif; color:#333333; line-height:1.4;">

  <!-- Full-width wrapper -->
  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
    <tr>
      <td align="center">
        <!-- Fixed-width container (700px) -->
        <table width="700" border="0" cellpadding="0" cellspacing="0" class="container" style="max-width:700px; width:100%;">
          <tr>
            <td style="padding:0 20px;">

              <!-- Order Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Kunde ordre oplysninger:</td>
                </tr>
                <tr>
                  <td style="font-size:16px; padding-bottom:15px;">Ordren er oprettet: ${new Date(orderDate).toLocaleDateString("da-DK")}</td>
                </tr>
                <tr>
                  <td style="background-color:#f2f3f2; padding:15px; font-weight:bold; font-size:15px; text-align:center;">Order nr: ${orderNumber}</td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Payment Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:30px 25px;">
                <tr>
                  <td style="font-size:19px; font-weight:bold; padding-bottom:15px;">Betalingsoplysninger</td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Betalingsmetode:</td></tr>
                      <tr><td style="font-size:16px;">${isInstallment ? `Delbetaling / Rater (${downPayment} DKK betalt i dag)` : 'Fuld betaling'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Oplysninger om betaleren</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.firstName} ${customerDetails.lastName}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">E-mail:</td></tr>
                      <tr><td style="font-size:16px;">${email || customerDetails.email || 'Not Provided'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Telefon:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.phone || 'Not Provided'}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Adresse:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.address}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Postnummer og by:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.postalCode} ${customerDetails.city}</td></tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Delivery Information -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:30px 25px; margin-bottom:20px;">
                <tr>
                  <td style="font-size:19px; font-weight:bold; padding-bottom:15px;">Leveringsoplysninger</td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.firstName} ${customerDetails.lastName}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Adresse:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.address}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Postnummer og by:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.postalCode} ${customerDetails.city}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Skole navn:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.Skolenavn}</td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">levering til skolen:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.deliverToSchool ? "Ja" : "Nej"}</td></tr>
                    </table>
                  </td>
                </tr>
                ${customerDetails.notes ? `
                <tr>
                  <td style="padding-bottom:10px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:15px; padding-bottom:5px;">Ordrebemærkninger:</td></tr>
                      <tr><td style="font-size:16px;">${customerDetails.notes}</td></tr>
                    </table>
                  </td>
                </tr>
                ` : ''}
              </table>

              <!-- Order Details Header -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background-color:#ffffff; padding:30px 20px 10px 20px; font-weight:bold; font-size:18px;">Ordre detaljer</td>
                </tr>
              </table>

              <!-- Package Summary -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fbfbfb;">
                <tr>
                  <td style="padding:30px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr><td style="font-weight:bold; font-size:18px; padding-bottom:10px;">${packageName}</td></tr>
                      <tr>
                        <td style="font-size:16px;">
                          <span style="font-weight:bold; margin-right:5px;">Pris:</span>
                          <span>${totalPrice} DKK</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Product Details Area -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:40px 30px;">

                <!-- Kokarde -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Kokarde</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Roset farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE['Roset farve'].name}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kokarde type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Kokarde}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Emblem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Emblem type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE?.Kokarde === 'Flag' ? (selectedOptions.KOKARDE?.Flag?.name || selectedOptions.KOKARDE?.Flag || selectedOptions.KOKARDE?.Type || 'Ikke valgt') : (selectedOptions.KOKARDE?.Type?.name || selectedOptions.KOKARDE?.Type || 'Ikke valgt')}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Uddannelsesbånd -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Uddannelsesbånd</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Huebånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Huebånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Materiale</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Materiale}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Hagerem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.Hagerem}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Broderi foran (Conditional) -->
                ${!selectedOptions.UDDANNELSESBÅND["Broderi foran"] ? `` : `
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Broderi foran</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Tekst maks. 20 tegn</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND["Broderi foran"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND["Broderi farve"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`}

                <!-- Broderi Bagpå -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Broderi Bagpå</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            ${!selectedOptions.BRODERI || !selectedOptions.BRODERI["Navne broderi"] ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Navnebroderi (Tekst) maks. 26</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI["Navne broderi"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI?.Broderifarve || 'Ikke valgt'}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ${!selectedOptions.BRODERI || !selectedOptions.BRODERI.Skolebroderi ? '' : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi (Tekst) maks. 35</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI.Skolebroderi}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Broderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BRODERI?.['Skolebroderi farve'] || 'Ikke valgt'}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Knap Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND['Knap farve']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">År</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.UDDANNELSESBÅND.år}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Skygge -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Skygge</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Type</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Type}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.SKYGGE.Type === 'Glimmer' ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Materiale</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Materiale}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skyggebånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.SKYGGE.Skyggebånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 1</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 1"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 1"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 2</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 2"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 2"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Linje 3</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.SKYGGE["Skyggegravering Line 3"] ? 'Ikke valgt' : selectedOptions.SKYGGE["Skyggegravering Line 3"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>


                <!-- Størrelse -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Størrelse</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Vælg størrelse (Size)</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.STØRRELSE["Vælg størrelse"]}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Millimeter tilpasningssæt</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.STØRRELSE["Millimeter tilpasningssæt"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Betræk -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Betræk</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Topkant</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Topkant === 'NONE' || selectedOptions.BETRÆK.Topkant === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Topkant}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${!shouldHideSelectors ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kantbånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Kantbånd === 'NONE' || selectedOptions.BETRÆK.Kantbånd === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Kantbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Stjerner === 'NONE' || selectedOptions.BETRÆK.Stjerner === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Stjerner}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.BETRÆK.Stjerner === "INGEN" ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flagbånd</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.BETRÆK.Flagbånd ? 'Fravalgt' : selectedOptions.BETRÆK.Flagbånd == 'Nej' ? 'Fravalgt' : selectedOptions.BETRÆK.Flagbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Foer -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Foer</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Svederem</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Svederem}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Sløjfe</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.FOER.Sløjfe}</td></tr>
                                </table>
                              </td>
                            </tr>
                           <tr>
  <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
    <table width="100%" border="0" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">
          Indvendigt foer billede
        </td>
      </tr>
      <tr>
        <td style="font-size:16px;">
          ${selectedOptions?.FOER?.['Indvendigt foer billede']
      ? `
                <img 
                  src="${selectedOptions?.FOER?.['Indvendigt foer billede']}" 
                  alt="Custom Inside Lining Photo"
                  style="width:100%; max-width:400px; height:auto; display:block; border-radius:10px;"
                />
              `
      : 'Ingen billede uploaded'
    }
        </td>
      </tr>
    </table>
  </td>
</tr>
                            ${!selectedOptions.FOER || !selectedOptions.FOER['Satin Type'] ? '' : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Satin Color</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.FOER['Satin Type'] ? 'Ikke valgt' : selectedOptions.FOER['Satin Type']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ${!selectedOptions.FOER || !selectedOptions.FOER['Silk Type'] ? '' : `
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Silk Color</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.FOER['Silk Type'] ? 'Ikke valgt' : selectedOptions.FOER['Silk Type']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Extra Cover -->
                <tr>
                  <td style="padding-bottom:25px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Ekstra betræk</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Tilvælg</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Tilvælg === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.EKSTRABETRÆK.Tilvælg === 'Ja' ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Farve}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Topkant</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Topkant === 'NONE' || selectedOptions.EKSTRABETRÆK.Topkant === 'None' ? 'Ingen' : selectedOptions.EKSTRABETRÆK.Topkant}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${!shouldHideSelectors ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Kantbånd</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK.Kantbånd === 'NONE' || selectedOptions.EKSTRABETRÆK.Kantbånd === 'None' ? 'Ingen' : selectedOptions.EKSTRABETRÆK.Kantbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Flagbånd</td></tr>
                                  <tr><td style="font-size:16px;">${!selectedOptions.EKSTRABETRÆK.Flagbånd ? 'Fravalgt' : selectedOptions.EKSTRABETRÆK.Flagbånd == 'Nej' ? 'Fravalgt' : selectedOptions.EKSTRABETRÆK.Flagbånd}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.BETRÆK.Stjerner === 'NONE' || selectedOptions.BETRÆK.Stjerner === 'None' ? 'Ingen' : selectedOptions.BETRÆK.Stjerner}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.BETRÆK.Stjerner === "INGEN" ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stjerner farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.KOKARDE.Emblem.name}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ` : ''}
                            ${!(selectedOptions.EKSTRABETRÆK?.Skolebroderi || selectedOptions.BRODERI?.Skolebroderi) ? `` : `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK?.Skolebroderi || selectedOptions.BRODERI?.Skolebroderi}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Skolebroderi farve</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.EKSTRABETRÆK?.['Skolebroderi farve'] || selectedOptions.BRODERI?.['Skolebroderi farve']}</td></tr>
                                </table>
                              </td>
                            </tr>`}
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Tilbehør -->
                <tr>
                  <td style="padding-top:20px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:18px; font-weight:bold; padding-bottom:15px; color:#333333;">Tilbehør</td>
                      </tr>
                      <tr>
                        <td style="background-color:#f7f8f7; padding:20px;">
                          <table width="100%" border="0" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Hueæske</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Hueæske}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ${selectedOptions.TILBEHØR['Premium æske'] ? `
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Premium æske</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Premium æske']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            ` : ''}
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Huekuglepen</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Huekuglepen === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Silkepude</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Silkepude === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Ekstra Kokarde</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Ekstra korkarde'] === 'Fravalgt' ? 'Fravalgt' : selectedOptions.TILBEHØR['Ekstra korkarde Text']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Handsker</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Handsker === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Stor kuglepen</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR["Store kuglepen"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Smarttag</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR["Smart Tag"] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Lille flag</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Lille Flag'] === 'Fravalgt' ? 'Fravalgt' : selectedOptions.TILBEHØR['Lille Flag Text']}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Fløjte</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Fløjte === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Lyskugle</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Lyskugle === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Luksus champagneglas</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR['Luksus champagneglas'] === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="border-bottom:1px solid #cdcdcd; padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Trompet</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Trompet === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:10px 0;">
                                <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                  <tr><td style="font-size:14px; text-transform:uppercase; padding-bottom:5px;">Bucketpins</td></tr>
                                  <tr><td style="font-size:16px;">${selectedOptions.TILBEHØR.Bucketpins === 'Ja' ? 'Ja' : 'Fravalgt'}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="height:15px; font-size:0; line-height:0;">&nbsp;</td>
                </tr>
              </table>

              <!-- Footer Total -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                        <td class="footer-total" style="background-color: #f2f3f2; padding: 20px; margin-top: 30px; margin-bottom: 30px;">
                            <div style="font-size: 18px; font-weight: bold; margin-bottom: 5px;">Total: ${totalPrice} DKK</div>
                            <div style="font-size: 14px; text-transform: uppercase;">Inklusiv moms</div>
                            <hr style="border: none; border-top: 1px solid #cdcdcd; margin: 15px 0;">
                            <div style="margin-bottom: 5px; font-size: 14px; text-transform: uppercase;">SUM: ${totalPrice} DKK</div>
                            <div style="margin-bottom: 5px; font-size: 14px; text-transform: uppercase;">LEVERING: ${handlingFee} DKK</div>
                            <div style="margin-bottom: 5px; font-size: 14px; text-transform: uppercase;">MOMS: ${(totalPrice * 0.20).toFixed(2)} DKK</div>

                            ${isInstallment ? `
                            <hr style="border: none; border-top: 1px solid #cdcdcd; margin: 15px 0;">
                            <div style="font-size: 15px; font-weight: bold; color: #111827; margin-bottom: 8px;">BETALINGSPLAN (DELBETALING)</div>
                            <table width="100%" border="0" cellpadding="6" cellspacing="0" style="background: #ffffff; border-radius: 6px; border: 1px solid #e5e7eb; margin-bottom: 12px; font-size: 13px; border-collapse: collapse;">
                              <thead>
                                <tr style="background: #f9fafb; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #4b5563;">
                                  <th align="left" style="padding: 6px 8px;">Rate</th>
                                  <th align="right" style="padding: 6px 8px;">Beløb</th>
                                  <th align="right" style="padding: 6px 8px;">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${installmentScheduleRowsHtml}
                              </tbody>
                            </table>
                            <div style="font-size: 14px; color: #166534; font-weight: bold; margin-bottom: 4px;">
                              ✓ Betalt i dag (1. rate): ${downPayment} DKK
                            </div>
                            <div style="font-size: 14px; color: #b45309; font-weight: bold;">
                              Resterende beløb til betaling: ${remainingInstallmentBalance.toFixed(2)} DKK
                            </div>
                            ` : ''}
                        </td>
                    </tr>
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;



  // Enhanced text version formatting
  const text = `
PREMIUM KVALITET & PERSONLIGT DESIGN
=====================================

Kære ${customerDetails.firstName} ${customerDetails.lastName},

Tak for din bestilling hos Studentlife.

Din bestilling med ordrenummer: ${orderNumber} er nu betalt.
Husk at tjekke, at alle detaljer er korrekte, herunder leveringstid (3 måneder fra bestilling, medmindre det er ekspres), skolens logo samt skolebroderi.

Vi håber, at du kommer til at elske din studenterhue.


ORDREOPLYSNINGER
-----------------
Ordren er oprettet: ${new Date(orderDate).toLocaleString('da-DK')}
Ordrenummer: ${orderNumber}


BETALINGSINFORMATION
---------------------
Navn: ${customerDetails.firstName} ${customerDetails.lastName}
Adresse: ${customerDetails.address}
Post & By: ${customerDetails.postalCode} ${customerDetails.city}


LEVERINGSINFORMATION
---------------------
Navn: ${customerDetails.firstName} ${customerDetails.lastName}
Adresse: ${customerDetails.address}
Post & By: ${customerDetails.postalCode} ${customerDetails.city}
Skole navn:: ${customerDetails.Skolenavn}
levering til skolen: ${customerDetails.deliverToSchool ? "Ja" : "Nej"}
${customerDetails.notes ? `Leveringsnote: ${customerDetails.notes}` : ''}


ORDRE DETALJER
---------------
${selectedOptions?.pakke?.name ? `Valgt pakke: ${selectedOptions.pakke.name}` : ''}
${selectedOptions?.pakke?.price ? `Pris: ${selectedOptions.pakke.price} DKK` : ''}

Information om huen:
--------------------
${Object.entries(selectedOptions)
      .map(([category, options]) => {
        const hasOptions = Object.values(options).some(val =>
          val && val !== '' && val !== null && val !== false &&
          !(typeof val === 'object' && Object.keys(val).length === 0)
        );
        if (!hasOptions) return '';

        const optionsText = Object.entries(options)
          .map(([key, value]) => {
            if (!value || value === '' || value === null || value === false) return '';

            if (typeof value === 'object' && value !== null) {
              if (value.name) {
                return `${formatLabel(key)}: ${formatValue(value.name)}`;
              }
              return Object.entries(value)
                .map(([subKey, subValue]) => {
                  if (subValue && subValue !== '' && subValue !== null && subValue !== false) {
                    return `${formatLabel(subKey)}: ${formatValue(subValue)}`;
                  }
                  return '';
                })
                .filter(Boolean)
                .join('\n');
            }
            return `${formatLabel(key)}: ${formatValue(value)}`;
          })
          .filter(Boolean)
          .join('\n');

        return `${formatLabel(category).toUpperCase()}\n${optionsText}\n`;
      })
      .filter(Boolean)
      .join('\n')}


TOTAL
------
Total: ${totalPrice} ${currency}
Inklusiv moms
------
SUM: ${totalPrice} ${currency}
LEVERING: ${handlingFee} ${currency}
Inklusiv moms
MOMS: 20% of the total price DKK (vat)



`;


  return {
    subject: `Tak for din bestilling hos Studentlife`,
    html,
    text
  };
};

const sendCapEmail = async (req, res) => {
  try {
    const {
      customerDetails,
      selectedOptions,
      totalPrice,
      currency,
      orderNumber,
      orderDate,
      email,
      packageName,
      program,
      capImages,
      installmentDetails,
    } = req.body;

    let parsedCustomerDetails = customerDetails;
    if (typeof parsedCustomerDetails === 'string') {
      try { parsedCustomerDetails = JSON.parse(parsedCustomerDetails); } catch (e) { }
    }
    let parsedSelectedOptions = selectedOptions;
    if (typeof parsedSelectedOptions === 'string') {
      try { parsedSelectedOptions = JSON.parse(parsedSelectedOptions); } catch (e) { }
    }
    let parsedInstallmentDetails = installmentDetails;
    if (typeof parsedInstallmentDetails === 'string') {
      try { parsedInstallmentDetails = JSON.parse(parsedInstallmentDetails); } catch (e) { }
    }

    let finalInstallmentDetails = parsedInstallmentDetails;
    if (!finalInstallmentDetails && orderNumber) {
      try {
        const dbOrder = await prisma.order.findUnique({
          where: { orderNumber },
          select: { installmentDetails: true }
        });
        if (dbOrder?.installmentDetails) {
          finalInstallmentDetails = typeof dbOrder.installmentDetails === 'string'
            ? JSON.parse(dbOrder.installmentDetails)
            : dbOrder.installmentDetails;
        }
      } catch (e) { }
    }

    const buildCapAttachments = (images) => {
      if (!images) return [];
      const parsed = typeof images === 'string' ? JSON.parse(images) : images;
      const labels = { front: 'Front View', back: 'Back View', top: 'Top View', bottom: 'Bottom View' };
      return Object.entries(labels).map(([key, label]) => {
        const data = parsed[key];
        if (!data || typeof data !== 'string' || !data.startsWith('data:image')) return null;
        const base64 = data.replace(/^data:image\/\w+;base64,/, '');
        return {
          filename: `${key}-view.png`,
          content: Buffer.from(base64, 'base64'),
          cid: `cap-${key}`,
        };
      }).filter(Boolean);
    };

    const capAttachments = buildCapAttachments(capImages);

    // Validate required fields
    if (!parsedCustomerDetails || !parsedSelectedOptions || !email) {
      return res.status(400).json({
        message: 'Missing required fields: customerDetails, selectedOptions, and email are required'
      });
    }

    const transporter = createEmailTransporter();
    const emailContent = capOrderEmail({
      customerDetails: parsedCustomerDetails,
      selectedOptions: parsedSelectedOptions,
      totalPrice: totalPrice || '299.00',
      currency: currency || 'DKK',
      orderNumber: orderNumber || `CAP-${Date.now()}`,
      orderDate: orderDate || new Date().toISOString(),
      packageName: packageName,
      program: program,
      email: email,
      installmentDetails: finalInstallmentDetails
    });
    const emailContentAdmin = capOrderAdminEmail({
      customerDetails: parsedCustomerDetails,
      selectedOptions: parsedSelectedOptions,
      totalPrice: totalPrice || '299.00',
      currency: currency || 'DKK',
      orderNumber: orderNumber || `CAP-${Date.now()}`,
      orderDate: orderDate || new Date().toISOString(),
      packageName: packageName,
      program: program,
      email: email,
      installmentDetails: finalInstallmentDetails
    });
    const emailContentFactory = await factoryOrderEmail({
      customerDetails: parsedCustomerDetails,
      selectedOptions: parsedSelectedOptions,
      totalPrice: totalPrice || '299.00',
      currency: currency || 'DKK',
      orderNumber: orderNumber || `CAP-${Date.now()}`,
      orderDate: orderDate || new Date().toISOString(),
      packageName: packageName,
      program: program,
      email: email
    });

    const mailOptions = {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
      attachments: capAttachments,
    };

    const mailOptionsAdmin = {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: 'salg@studentlife.dk',
      // to: 'abdulahad010274@gmail.com',
      subject: emailContentAdmin.subject,
      html: emailContentAdmin.html,
      text: emailContentAdmin.text
    };

    const mailOptionsFactory = {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: 'salg@studentlife.dk',
      // to: 'abdulahad010274@gmail.com',
      subject: emailContentFactory.subject,
      html: emailContentFactory.html,
      text: emailContentFactory.text
    };

    const finalOrderNum = orderNumber || `CAP-${Date.now()}`;
    mailOptions.__logMeta = { orderNumber: finalOrderNum };
    mailOptionsAdmin.__logMeta = { orderNumber: finalOrderNum };
    mailOptionsFactory.__logMeta = { orderNumber: finalOrderNum };

    // Send email
    const emailResult = await transporter.sendMail(mailOptions);
    const emailResultAdmin = await transporter.sendMail(mailOptionsAdmin);
    const emailResultFactory = await transporter.sendMail(mailOptionsFactory);

    // Optionally save to database using Prisma
    try {
      const orderData = {
        customerDetails,
        selectedOptions,
        totalPrice: parseFloat(totalPrice) || 299.00,
        currency: currency || 'DKK',
        orderNumber: orderNumber || `CAP-${Date.now()}`,
        orderDate: orderDate ? new Date(orderDate) : new Date(),
        customerEmail: email,
        status: 'PENDING'
      };

      // const result = await prisma.order.create({
      //   data: orderData
      // });

      res.status(200).json({
        message: 'Order created and email sent successfully',
        // orderId: result.id,
        // orderNumber: result.orderNumber,
        emailResult: {
          messageId: emailResult.messageId,
          accepted: emailResult.accepted
        }
      });
    } catch (dbError) {
      console.error('Database Error:', dbError);
      // Still return success for email even if DB fails
      res.status(200).json({
        message: 'Email sent successfully but database save failed',
        emailResult: {
          messageId: emailResult.messageId,
          accepted: emailResult.accepted
        },
        warning: 'Order not saved to database'
      });
    }

  } catch (error) {
    console.error('Send Cap Email Error:', error);
    res.status(500).json({
      message: 'Internal Server Error',
      error: error.message
    });
  }
};

// Concurrency lock sets to prevent duplicate order creations and double emails
const processingOrders = new Set();
const processedWebhookEventIds = new Set();

/**
 * Reusable helper: Process a successful Cap Configurator Order
 * Used by Stripe Webhook, Frisbii Webhook, and fail-safe checkout-session retrieval
 */
const processSuccessfulCapOrder = async (tempOrderId, orderDataOverride = null) => {
  if (!tempOrderId) return null;

  // 1. In-memory Mutex: Drop any duplicate call while an order is currently being processed
  if (processingOrders.has(tempOrderId)) {
    console.log(`⚠️ Order ${tempOrderId} is already being processed. Dropping duplicate call.`);
    return null;
  }
  processingOrders.add(tempOrderId);

  // Retain lock for 60 seconds so near-simultaneous duplicate webhooks or page refreshes are dropped
  setTimeout(() => {
    processingOrders.delete(tempOrderId);
  }, 60000);

  try {
    let orderData = orderDataOverride;

    if (!orderData) {
      const tempOrders = await prisma.$queryRaw`SELECT * FROM TempOrder WHERE id = ${tempOrderId}`;
      if (!tempOrders || tempOrders.length === 0) {
        console.log(`ℹ️ TempOrder ${tempOrderId} not found (it may have already been claimed and processed).`);
        return null;
      }

      const tempOrder = tempOrders[0];
      orderData = tempOrder.orderData;
      if (typeof orderData === 'string') {
        try { orderData = JSON.parse(orderData); } catch (e) { }
      }
    }

    if (!orderData) return null;

    // 2. ATOMIC CLAIM: Delete from TempOrder immediately BEFORE doing DB create or sending emails!
    // This guarantees that any concurrent webhook or redirect thread that reaches this point
    // will find 0 rows in TempOrder and cannot re-process!
    // Keep TempOrder until the order and analytics ledger commit successfully.

    // 3. Guard against duplicate order creation if already exists in DB
    if (orderData.orderNumber) {
      const existingOrder = await prisma.order.findFirst({
        where: { orderNumber: orderData.orderNumber }
      });
      if (existingOrder) {
        console.log(`ℹ️ Order ${orderData.orderNumber} already exists in database. Skipping duplicate creation.`);
        return existingOrder;
      }
    }

    const paidStatus = await prisma.orderStatus.findUnique({ where: { slug: 'paid' } });

    let finalInstallmentDetails = null;
    if (orderData.isInstallment && orderData.installmentPlanId) {
      const plan = await prisma.installmentPlan.findUnique({
        where: { id: orderData.installmentPlanId }
      });
      if (plan) {
        const downPayment = plan.downPaymentAmount || 399;
        const remainingAmount = Math.max(0, orderData.finalPrice - downPayment);
        let installmentRows = plan.installments;
        if (typeof installmentRows === 'string') {
          try { installmentRows = JSON.parse(installmentRows); } catch { installmentRows = []; }
        }
        if (!Array.isArray(installmentRows)) {
          installmentRows = [];
        }

        const installmentCount = installmentRows.length;
        const installmentAmount = installmentCount > 0 ? (remainingAmount / installmentCount).toFixed(2) : 0;

        const generatedInstallments = [
          {
            amount: downPayment,
            label: "1. betaling (ved bestilling)",
            status: 'Paid',
            paidAt: new Date().toISOString()
          }
        ];

        for (let i = 0; i < installmentCount; i++) {
          generatedInstallments.push({
            amount: parseFloat(installmentAmount),
            label: installmentRows[i]?.label || `${i + 2}. rate`,
            status: 'Pending',
            paidAt: null
          });
        }

        finalInstallmentDetails = {
          downPayment,
          installments: generatedInstallments
        };
      }
    }

    const stringifyIfObject = (val) => {
      if (val === null || val === undefined) return null;
      return typeof val === 'object' ? JSON.stringify(val) : String(val);
    };

    const customerDetailsStr = stringifyIfObject(orderData.customerDetails) || '{}';
    const selectedOptionsStr = stringifyIfObject(orderData.selectedOptions) || '{}';
    const capImagesStr = stringifyIfObject(orderData.capImages);
    const installmentDetailsStr = stringifyIfObject(finalInstallmentDetails);

    const order = await prisma.$transaction(async (tx) => {
      // Serialize simultaneous webhook and success-page finalization for this checkout.
      await tx.$queryRaw`SELECT id FROM TempOrder WHERE id = ${tempOrderId} FOR UPDATE`;
      const existing = await tx.order.findFirst({ where: { orderNumber: orderData.orderNumber } });
      if (existing) return existing;
      const createdOrder = await tx.order.create({
      data: {
        customerDetails: customerDetailsStr,
        selectedOptions: selectedOptionsStr,
        totalPrice: parseFloat(orderData.finalPrice) || 0,
        currency: orderData.currency || 'DKK',
        orderNumber: orderData.orderNumber,
        orderDate: orderData.orderDate || new Date(),
        customerEmail: orderData.email,
        status: paidStatus ? paidStatus.name.toUpperCase().replace(/\s+/g, '_') : 'PAID',
        statusId: paidStatus?.id || null,
        packageName: orderData.packageName,
        program: orderData.program,
        customerId: orderData.customerId,
        capImages: capImagesStr,
        discountCodeId: orderData.discountRecord?.id || null,
        discountAmount: orderData.discountAmount,
        installmentPlanId: orderData.installmentPlanId ? parseInt(orderData.installmentPlanId) : null,
        installmentDetails: installmentDetailsStr,
      },
    });
      await queuePurchase(tx, createdOrder, { ...orderData, paymentRef: tempOrderId });
      await tx.$executeRaw`DELETE FROM TempOrder WHERE id = ${tempOrderId}`;
      return createdOrder;
    });

    // Vercel runs no background interval (server.js is not deployed), so deliver this order's
    // purchase to GA4 + the tracker now. On failure it stays queued for /api/cron/flush-purchases.
    await flushPurchases(prisma, fetch, { transactionId: order.orderNumber })
      .catch(err => console.error('Purchase analytics delivery failed:', err.message));

    if (orderData.discountRecord) {
      await prisma.discountCode.update({
        where: { id: orderData.discountRecord.id },
        data: { usedAt: new Date(), usedByOrderId: order.id },
      }).catch(err => console.error("Error updating discount code:", err.message));
    }

    // Cancel pending marketing SMS campaigns now that order is confirmed
    if (orderData.customerId) {
      const { cancelPendingCampaignMessages } = require('../services/sms.service');
      await cancelPendingCampaignMessages(orderData.customerId).catch(err => {
        console.error("Failed to cancel pending campaign messages after order creation:", err);
      });
    }

    await sendCapEmail(
      {
        body: {
          customerDetails: orderData.customerDetails,
          selectedOptions: orderData.selectedOptions,
          totalPrice: order.totalPrice,
          currency: order.currency,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate,
          email: order.customerEmail,
          packageName: order.packageName,
          program: order.program,
          capImages: order.capImages,
          installmentDetails: order.installmentDetails,
        }
      },
      { status: () => ({ json: () => { } }) }
    ).catch(err => console.error("❌ Email sending error in processSuccessfulCapOrder:", err.message));

    // Send automatic Admin Payment Receipt Email for Frisbii / Flatpay
    try {
      const { sendOrQueuePaymentReceipt } = require('../services/paymentReceipt.service');
      const isInst = Boolean(order.installmentPlanId || finalInstallmentDetails);
      const custObj = typeof orderData.customerDetails === 'object' ? orderData.customerDetails : {};
      const customerFullName = `${custObj.firstName || ''} ${custObj.lastName || ''}`.trim() || 'Kunde';
      
      const chargeAmount = isInst && finalInstallmentDetails?.downPayment
        ? parseFloat(finalInstallmentDetails.downPayment)
        : parseFloat(order.totalPrice);

      const lineItemDesc = isInst
        ? `Cap Order (1. betaling - Rate 1) : ${order.orderNumber} × 1`
        : `Cap Order : ${order.orderNumber} × 1`;

      sendOrQueuePaymentReceipt({
        orderNumber: order.orderNumber,
        orderId: order.id,
        orderType: 'CAP_ORDER',
        amount: chargeAmount,
        currency: order.currency || 'DKK',
        paymentDate: order.orderDate || new Date(),
        transactionId: tempOrderId,
        receiptNumber: tempOrderId,
        customerName: customerFullName,
        customerEmail: order.customerEmail,
        lineItems: [
          {
            description: lineItemDesc,
            amount: chargeAmount
          }
        ]
      }).catch(rErr => console.error("Error queueing admin payment receipt:", rErr.message));
    } catch (receiptErr) {
      console.error("Error triggering payment receipt for cap order:", receiptErr.message);
    }

    console.log(`✅ Order ${order.orderNumber} successfully processed and confirmed.`);
    return order;
  } catch (err) {
    console.error("❌ Error in processSuccessfulCapOrder:", err.message);
    throw err;
  }
};


/**
 * Reusable helper: Process a successful Installment payment
 */

/**
 * Helper: Render a beautiful branded HTML status / error page
 */
const renderStyledMessagePage = ({ title, heading, message, buttonText = 'Tilbage til butikken', buttonUrl = 'https://studentlife.dk', isSuccess = true }) => {
  return `
<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Studentlife</title>
</head>
<body style="margin:0; padding:40px 15px; font-family:Arial, sans-serif; background-color:#f8fafc; color:#1e293b; text-align:center;">
  <div style="max-width:520px; margin:0 auto; background:#ffffff; border-radius:12px; padding:36px 24px; box-shadow:0 4px 6px -1px rgba(0,0,0,0.05); border:1px solid #e2e8f0;">
    <div style="margin-bottom:24px;">
      <img src="https://studenterhue.studentlife.dk/studentlife/image/landing/email.png" alt="Studentlife" style="max-height:55px;">
    </div>
    <div style="display:inline-block; width:56px; height:56px; line-height:56px; border-radius:50%; background:${isSuccess ? '#dcfce7' : '#fee2e2'}; color:${isSuccess ? '#166534' : '#ef4444'}; font-size:26px; margin-bottom:16px;">
      ${isSuccess ? '✓' : '!'}
    </div>
    <h2 style="margin:0 0 10px 0; font-size:20px; color:#0f172a;">${heading}</h2>
    <p style="margin:0 0 28px 0; font-size:14px; color:#64748b; line-height:1.6;">
      ${message}
    </p>
    <a href="${buttonUrl}" style="display:inline-block; padding:12px 28px; background:#0f172a; color:#ffffff; text-decoration:none; border-radius:8px; font-size:14px; font-weight:600;">
      ${buttonText}
    </a>
  </div>
</body>
</html>
  `;
};

/**
 * Branded Installment Payment Request Email (when next rate is due)
 */
const buildInstallmentPaymentRequestEmail = ({ order, installment, installmentIndex, paymentLink }) => {
  let custDetails = order.customerDetails;
  if (typeof custDetails === 'string') {
    try { custDetails = JSON.parse(custDetails); } catch (e) { custDetails = {}; }
  }
  const customerName = custDetails?.firstName
    ? `${custDetails.firstName} ${custDetails.lastName || ''}`.trim()
    : 'Kunde';

  let details = order.installmentDetails;
  if (typeof details === 'string') {
    try { details = JSON.parse(details); } catch (e) { details = {}; }
  }

  const installments = (details && Array.isArray(details.installments)) ? details.installments : [];
  let totalPaid = 0;
  installments.forEach((inst) => {
    if (inst.status === 'Paid') {
      totalPaid += parseFloat(inst.amount || 0);
    }
  });

  const totalPrice = parseFloat(order.totalPrice || 0);
  const remainingAmount = Math.max(0, totalPrice - totalPaid);

  const installmentRowsHtml = installments.map((inst, idx) => {
    const isPaid = inst.status === 'Paid';
    const isCurrent = idx === parseInt(installmentIndex);

    let statusBadge = '';
    let rowBg = '#ffffff';

    if (isPaid) {
      statusBadge = '<span style="color:#166534; font-weight:bold; background:#dcfce7; padding:3px 8px; border-radius:4px; font-size:12px;">✓ Betalt</span>';
    } else if (isCurrent) {
      statusBadge = '<span style="color:#1d4ed8; font-weight:bold; background:#dbeafe; padding:3px 8px; border-radius:4px; font-size:12px;">Klar til betaling</span>';
      rowBg = '#eff6ff';
    } else {
      statusBadge = '<span style="color:#854d0e; font-weight:bold; background:#fef9c3; padding:3px 8px; border-radius:4px; font-size:12px;">Afventer</span>';
    }

    const dueDateText = inst.dueDate ? new Date(inst.dueDate).toLocaleDateString('da-DK') : '-';

    return `
      <tr style="background-color: ${rowBg}; border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 10px 12px; font-size: 14px; color: #111827;">
          <strong>${inst.label || `${idx + 1}. rate`}</strong>
        </td>
        <td style="padding: 10px 12px; font-size: 14px; color: #4b5563;">
          ${dueDateText}
        </td>
        <td style="padding: 10px 12px; font-size: 14px; text-align: right; color: #111827; font-weight: bold;">
          ${inst.amount} DKK
        </td>
        <td style="padding: 10px 12px; text-align: right;">
          ${statusBadge}
        </td>
      </tr>
    `;
  }).join('');

  const dueDateFormatted = installment.dueDate ? new Date(installment.dueDate).toLocaleDateString('da-DK') : '';

  const html = `
<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Klar til betaling af næste rate - Studentlife</title>
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, sans-serif; color:#333333; line-height:1.4;">
  <div style="text-align: center; padding: 20px 5px;">
    <img src="https://studenterhue.studentlife.dk/studentlife/image/landing/email.png" alt="Studentlife" style="max-width: 100%; height: auto;">
  </div>

  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
    <tr>
      <td align="center">
        <table width="700" border="0" cellpadding="0" cellspacing="0" style="max-width:700px; width:100%;">
          <tr>
            <td style="padding:0 20px;">
              
              <!-- Banner -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border-top:1px solid #e5e7eb; border-bottom:1px solid #e5e7eb;">
                <tr>
                  <td align="center" style="padding:15px 0;">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:15px; font-weight:bold; color:#111827; padding:0 15px;">✓ Sikker betaling</td>
                        <td style="font-size:15px; font-weight:bold; color:#111827; padding:0 15px;">✓ Automatisk bekræftelse</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr><td style="height:20px;">&nbsp;</td></tr>
              </table>

              <!-- Greeting Section -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:12px;">Kære ${customerName},</td></tr>
                <tr>
                  <td style="font-size:16px; padding-bottom:15px; line-height:1.5; color:#374151;">
                    Din næste rate for din studenterhueordre (<strong>${order.orderNumber}</strong>) er nu klar til betaling.
                  </td>
                </tr>
              </table>

              <!-- Order & Rate Callout Box -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:24px; margin-bottom:20px;">
                <tr>
                  <td>
                    <div style="font-size:12px; font-weight:bold; text-transform:uppercase; color:#64748b; letter-spacing:0.5px;">Forfalden rate</div>
                    <div style="font-size:24px; font-weight:bold; color:#0f172a; margin:6px 0 2px 0;">${installment.amount} DKK</div>
                    <div style="font-size:15px; color:#334155; font-weight:bold; margin-bottom:12px;">${installment.label || `${parseInt(installmentIndex) + 1}. rate`}</div>

                    <table border="0" cellpadding="0" cellspacing="0" style="margin-top:10px;">
                      <tr>
                        <td align="center" style="border-radius:6px; background-color:#16a34a;">
                          <a href="${paymentLink}" target="_blank" style="display:inline-block; padding:14px 28px; font-size:16px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:6px; background-color:#16a34a;">
                            Betal din rate nu (${installment.amount} DKK) →
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Schedule Table -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:20px; margin-bottom:20px;">
                <tr>
                  <td style="font-size:17px; font-weight:bold; padding-bottom:10px; color:#111827;">
                    Status på din afdragsordning
                  </td>
                </tr>
                <tr>
                  <td>
                    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse; border:1px solid #e5e7eb; border-radius:6px; overflow:hidden;">
                      <thead>
                        <tr style="background-color:#f9fafb; border-bottom:1px solid #e5e7eb;">
                          <th style="padding:10px 12px; text-align:left; font-size:13px; color:#4b5563;">Rate</th>
                          <th style="padding:10px 12px; text-align:right; font-size:13px; color:#4b5563;">Beløb</th>
                          <th style="padding:10px 12px; text-align:right; font-size:13px; color:#4b5563;">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${installmentRowsHtml}
                      </tbody>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Summary Totals -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:20px; border-radius:6px; margin-bottom:25px;">
                <tr>
                  <td>
                    <div style="font-size:15px; font-weight:bold; color:#111827; margin-bottom:6px;">Samlet ordre: ${totalPrice} DKK</div>
                    <div style="font-size:14px; color:#166534; font-weight:bold; margin-bottom:4px;">✓ Allerede betalt: ${totalPaid} DKK</div>
                    <div style="font-size:14px; color:#b45309; font-weight:bold;">Resterende beløb: ${remainingAmount.toFixed(2)} DKK</div>
                  </td>
                </tr>
              </table>

              <!-- Footer Signature -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="border-top:1px solid #cdcdcd; padding-top:15px;">
                <tr>
                  <td style="font-size:14px; color:#6b7280; line-height:1.5;">
                    <p style="margin:0 0 10px 0;">Er du i tvivl om noget? Kundeservice er altid klar til at hjælpe dig på <a href="mailto:info@studentlife.dk" style="color:#111827; font-weight:bold; text-decoration:none;">info@studentlife.dk</a>.</p>
                    <p style="margin:0 0 10px 0;">Vi ønsker dig en dejlig dag,</p>
                    <p style="margin:0; font-weight:bold; color:#111827;">Studentlife 😊</p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return {
    subject: `Din næste rate for ordre ${order.orderNumber} er klar til betaling`,
    html,
    text: `Kære ${customerName},\n\nDin næste rate (${installment.label}) på ${installment.amount} DKK for ordre ${order.orderNumber} er klar til betaling.\n\nBetal her: ${paymentLink}\n\nMed venlig hilsen,\nStudentlife`
  };
};

/**
 * Branded Installment Confirmation Email (sent when customer pays a rate)
 */
const sendInstallmentConfirmationEmail = async ({ order, installment, installmentIndex, details, overrideRecipientEmail }) => {
  try {
    const transporter = createEmailTransporter();

    let custDetails = order.customerDetails;
    if (typeof custDetails === 'string') {
      try { custDetails = JSON.parse(custDetails); } catch (e) { custDetails = {}; }
    }
    const customerName = custDetails?.firstName
      ? `${custDetails.firstName} ${custDetails.lastName || ''}`.trim()
      : 'Kunde';

    const formatDkkAmount = (val) => {
      const num = parseFloat(val) || 0;
      return num % 1 === 0 ? num.toString() : num.toFixed(2);
    };

    const installments = (details && Array.isArray(details.installments)) ? details.installments : [];
    let totalPaid = 0;
    installments.forEach(inst => {
      if (inst.status === 'Paid') {
        totalPaid += parseFloat(inst.amount || 0);
      }
    });
    const totalPrice = parseFloat(order.totalPrice || 0);
    const remainingAmount = Math.max(0, totalPrice - totalPaid);
    const isFullyPaid = remainingAmount <= 0;

    const installmentRowsHtml = installments.map((inst, index) => {
      const isPaid = inst.status === 'Paid';
      const statusBadge = isPaid
        ? '<span style="color: #166534; font-weight: bold; background: #dcfce7; padding: 3px 8px; border-radius: 4px; font-size: 12px;">✓ Betalt</span>'
        : '<span style="color: #854d0e; font-weight: bold; background: #fef9c3; padding: 3px 8px; border-radius: 4px; font-size: 12px;">Afventer</span>';

      const paidDateStr = inst.paidAt
        ? `<div style="font-size: 11px; color: #6b7280;">Betalt: ${new Date(inst.paidAt).toLocaleDateString('da-DK')}</div>`
        : '';

      return `
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 10px 12px; font-size: 14px; color: #111827;">
            <strong>${inst.label || `${index + 1}. rate`}</strong>
            ${paidDateStr}
          </td>
          <td style="padding: 10px 12px; font-size: 14px; text-align: right; color: #111827; font-weight: bold;">
            ${formatDkkAmount(inst.amount)} DKK
          </td>
          <td style="padding: 10px 12px; text-align: right;">
            ${statusBadge}
          </td>
        </tr>
      `;
    }).join('');

    const paidDateForCard = installment.paidAt ? new Date(installment.paidAt) : new Date();
    const formattedPaidDate = paidDateForCard.toLocaleDateString('da-DK');

    const html = `
<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bekræftelse på ratebetaling - Studentlife</title>
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, sans-serif; color:#333333; line-height:1.4;">
  <div style="text-align: center; padding: 20px 5px;">
    <img src="https://studenterhue.studentlife.dk/studentlife/image/landing/email.png" alt="Studentlife" style="max-width: 100%; height: auto;">
  </div>

  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
    <tr>
      <td align="center">
        <table width="700" border="0" cellpadding="0" cellspacing="0" style="max-width:700px; width:100%;">
          <tr>
            <td style="padding:0 20px;">
              
              <!-- Banner -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border-top:1px solid #e5e7eb; border-bottom:1px solid #e5e7eb;">
                <tr>
                  <td align="center" style="padding:15px 0;">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:15px; font-weight:bold; color:#111827; padding:0 15px;">✓ Betaling modtaget</td>
                        <td style="font-size:15px; font-weight:bold; color:#111827; padding:0 15px;">✓ Opdateret oversigt</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr><td style="height:20px;">&nbsp;</td></tr>
              </table>

              <!-- Greeting Section -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr><td style="font-size:18px; font-weight:bold; padding-bottom:12px;">Kære ${customerName},</td></tr>
                <tr>
                  <td style="font-size:16px; padding-bottom:15px; line-height:1.5; color:#374151;">
                    Mange tak for din betaling! Vi bekræfter hermed, at din ratebetaling for ordre <strong>${order.orderNumber}</strong> er gennemført.
                  </td>
                </tr>
              </table>

              <!-- Success Card -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:24px; margin-bottom:20px;">
                <tr>
                  <td>
                    <div style="font-size:12px; color:#166534; text-transform:uppercase; font-weight:bold; letter-spacing:0.5px;">✓ Betaling gennemført</div>
                    <div style="font-size:24px; font-weight:bold; color:#15803d; margin:6px 0 2px 0;">${formatDkkAmount(installment.amount)} DKK</div>
                    <div style="font-size:15px; color:#166534; font-weight:bold;">${installment.label || 'Rate'}</div>
                    <div style="font-size:13px; color:#15803d; margin-top:4px;">Dato: ${formattedPaidDate}</div>
                  </td>
                </tr>
              </table>

              ${isFullyPaid ? `
              <!-- Fully Paid Celebration Card -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:16px; margin-bottom:20px;">
                <tr>
                  <td style="text-align:center;">
                    <div style="font-size:18px; font-weight:bold; color:#1e40af; margin-bottom:4px;">🎉 Tillykke! Alle rater er nu betalt!</div>
                    <div style="font-size:14px; color:#3b82f6;">Din ordre er nu fuldt betalt og klar til levering.</div>
                  </td>
                </tr>
              </table>
              ` : ''}

              <!-- Schedule Table -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:10px; margin-bottom:20px;">
                <tr>
                  <td style="font-size:17px; font-weight:bold; padding-bottom:10px; color:#111827;">
                    Status på din afdragsordning
                  </td>
                </tr>
                <tr>
                  <td>
                    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse; border:1px solid #e5e7eb; border-radius:6px; overflow:hidden;">
                      <thead>
                        <tr style="background-color:#f9fafb; border-bottom:1px solid #e5e7eb;">
                          <th style="padding:10px 12px; text-align:left; font-size:13px; color:#4b5563;">Rate</th>
                          <th style="padding:10px 12px; text-align:right; font-size:13px; color:#4b5563;">Beløb</th>
                          <th style="padding:10px 12px; text-align:right; font-size:13px; color:#4b5563;">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${installmentRowsHtml}
                      </tbody>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Summary Totals -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f2f3f2; padding:20px; border-radius:6px; margin-bottom:25px;">
                <tr>
                  <td>
                    <div style="font-size:15px; font-weight:bold; color:#111827; margin-bottom:6px;">Samlet ordre: ${formatDkkAmount(totalPrice)} DKK</div>
                    <div style="font-size:14px; color:#166534; font-weight:bold; margin-bottom:4px;">✓ Samlet betalt: ${formatDkkAmount(totalPaid)} DKK</div>
                    <div style="font-size:14px; color:#b45309; font-weight:bold;">Resterende beløb: ${formatDkkAmount(remainingAmount)} DKK</div>
                  </td>
                </tr>
              </table>

              <!-- Footer Signature -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="border-top:1px solid #cdcdcd; padding-top:15px;">
                <tr>
                  <td style="font-size:14px; color:#6b7280; line-height:1.5;">
                    <p style="margin:0 0 10px 0;">Er du i tvivl om noget? Kundeservice er altid klar til at hjælpe dig på <a href="mailto:info@studentlife.dk" style="color:#111827; font-weight:bold; text-decoration:none;">info@studentlife.dk</a>.</p>
                    <p style="margin:0 0 10px 0;">Vi ønsker dig en dejlig dag,</p>
                    <p style="margin:0; font-weight:bold; color:#111827;">Studentlife 😊</p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const targetEmail = (overrideRecipientEmail || order.customerEmail || '').trim();
    if (!targetEmail) {
      throw new Error('No valid recipient email address found for this order');
    }

    const mailResult = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: targetEmail,
      subject: `Kvittering for modtaget ratebetaling - Ordre ${order.orderNumber}`,
      html,
      text: `Kære ${customerName},\n\nMange tak for din betaling! Din ratebetaling (${installment.label}) på ${installment.amount} DKK for ordre ${order.orderNumber} er gennemført.\nResterende beløb: ${remainingAmount.toFixed(2)} DKK.\n\nMed venlig hilsen,\nStudentlife`,
      __logMeta: { orderNumber: order.orderNumber },
    });

    console.log(`✅ Installment confirmation email sent to ${targetEmail} for order ${order.orderNumber} (rate index ${installmentIndex})`);
    return { success: true, recipient: targetEmail, messageId: mailResult?.messageId };
  } catch (err) {
    console.error("❌ Error sending installment confirmation email:", err);
    throw err;
  }
};

const processSuccessfulInstallmentPayment = async (orderId, installmentIndex) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: parseInt(orderId) } });
    if (order && order.installmentDetails) {
      let details = order.installmentDetails;
      if (typeof details === 'string') {
        try { details = JSON.parse(details); } catch (e) { details = {}; }
      }
      const idx = parseInt(installmentIndex);
      if (details && Array.isArray(details.installments) && details.installments[idx]) {
        const targetInstallment = details.installments[idx];

        // Idempotency guard: Don't send duplicate emails if already marked Paid
        if (targetInstallment.status === 'Paid') {
          console.log(`ℹ️ Installment ${idx + 1} for order ${orderId} is already Paid. Skipping.`);
          return;
        }

        targetInstallment.status = 'Paid';
        targetInstallment.paidAt = new Date().toISOString();

        await prisma.order.update({
          where: { id: parseInt(orderId) },
          data: { installmentDetails: JSON.stringify(details) }
        });
        console.log(`✅ Installment ${idx + 1} paid for order ${orderId}`);

        // Send confirmation email with full overview to the user
        await sendInstallmentConfirmationEmail({
          order,
          installment: targetInstallment,
          installmentIndex: idx,
          details
        }).catch(err => console.error("Error sending installment confirmation email:", err));

        // Send automatic Admin Payment Receipt Email for Frisbii / Flatpay
        try {
          const { sendOrQueuePaymentReceipt } = require('../services/paymentReceipt.service');
          let custObj = order.customerDetails;
          if (typeof custObj === 'string') {
            try { custObj = JSON.parse(custObj); } catch (e) { custObj = {}; }
          }
          const customerFullName = `${custObj?.firstName || ''} ${custObj?.lastName || ''}`.trim() || 'Kunde';
          const instHandle = `inst_${order.id}_${idx}`;
          const instAmount = parseFloat(targetInstallment.amount) || 0;
          const instLabel = targetInstallment.label || `${idx + 1}. rate`;

          sendOrQueuePaymentReceipt({
            orderNumber: order.orderNumber,
            orderId: order.id,
            orderType: 'INSTALLMENT',
            amount: instAmount,
            currency: order.currency || 'DKK',
            paymentDate: new Date(),
            transactionId: instHandle,
            receiptNumber: instHandle,
            customerName: customerFullName,
            customerEmail: order.customerEmail,
            lineItems: [
              {
                description: `Installment Rate : ${instLabel} (${order.orderNumber})`,
                amount: instAmount
              }
            ]
          }).catch(rErr => console.error("Error queueing installment admin payment receipt:", rErr.message));
        } catch (receiptErr) {
          console.error("Error triggering payment receipt for installment:", receiptErr.message);
        }
      }
    }
  } catch (err) {
    console.error("❌ Error updating installment payment:", err.message);
  }
};

/**
 * Create checkout session (Supports both Flatpay/Frisbii and Stripe)
 */
const stripePayment = async (req, res) => {
  const {
    customerDetails,
    selectedOptions,
    totalPrice,
    currency,
    orderDate,
    email,
    packageName,
    program,
    discountCode,
    isInstallment,
    installmentPlanId,
  } = req.body;

  // Server-generated, same CAP-<timestamp> format as before (the browser cannot choose it).
  const orderNumber = `CAP-${Date.now()}`;
  try {
    if (!Number.isFinite(Number(totalPrice)) || Number(totalPrice) < 0) return res.status(400).json({ message: 'Invalid order total' });
    const { upsertCustomerFromOrder, applyDiscountCode } = require('../services/core.service');

    const customer = await upsertCustomerFromOrder(customerDetails, email);

    let finalPrice = parseFloat(totalPrice);
    let discountRecord = null;
    let discountAmount = null;

    if (discountCode) {
      const result = await applyDiscountCode(discountCode, customerDetails?.phone, finalPrice);
      discountRecord = result.discount;
      if (discountRecord) {
        if (discountRecord.type === 'FIXED') {
          discountAmount = discountRecord.value;
        } else if (discountRecord.type === 'PERCENTAGE' && discountRecord.value) {
          const originalPrice = finalPrice / (1 - (discountRecord.value / 100));
          discountAmount = Math.round((originalPrice - finalPrice) * 100) / 100;
        } else {
          discountAmount = result.discountAmount;
        }
      }
    }

    let chargeAmount = finalPrice;
    let validatedIsInstallment = false;

    if (isInstallment) {
      if (installmentPlanId) {
        const plan = await prisma.installmentPlan.findUnique({
          where: { id: installmentPlanId }
        });
        if (plan && plan.isActive) {
          const progMatch = plan.program === 'all' || (plan.program || '').toLowerCase() === (program || '').toLowerCase();
          const tierMatch = plan.packageTier === 'all' || (plan.packageTier || '').toLowerCase() === (packageName || 'standard').toLowerCase();
          if (progMatch && tierMatch) {
            validatedIsInstallment = true;
            chargeAmount = plan.downPaymentAmount != null ? plan.downPaymentAmount : 399;
          }
        }
      }

      if (!validatedIsInstallment) {
        throw new Error("Den valgte pakke understøtter ikke afdragsordning, eller den er deaktiveret.");
      }
    }

    const { v4: uuidv4 } = require('uuid');
    const tempOrderId = uuidv4();

    const isFlatpay = flatpayService.isFlatpayActive();

    // Store in temporary table
    await prisma.$executeRaw`
      INSERT INTO TempOrder (id, orderData) 
      VALUES (${tempOrderId}, ${JSON.stringify({
      ...req.body,
      orderNumber,
      isInstallment: validatedIsInstallment,
      customerId: customer.id,
      finalPrice,
      discountRecord,
      discountAmount,
      installmentPlanId: validatedIsInstallment ? installmentPlanId : null,
      gateway: isFlatpay ? 'flatpay' : 'stripe'
    })})
    `;

    const { frontendUrl } = req.body;
    let clientUrl = frontendUrl || req.headers.origin || 'http://localhost:5173/devstudentlife';
    clientUrl = clientUrl || 'https://studenterhue.studentlife.dk/studentlife';
    if (typeof clientUrl === 'string') {
      if (clientUrl.endsWith('/')) {
        clientUrl = clientUrl.slice(0, -1);
      }
      if (!clientUrl.includes('/devstudentlife') && !clientUrl.includes('/studentlife')) {
        clientUrl = `${clientUrl}/devstudentlife`;
      }
    }

    // 🌟 FLATPAY / FRISBII GATEWAY
    if (isFlatpay) {
      const chargeSession = await flatpayService.createChargeSession({
        handle: tempOrderId,
        amount: chargeAmount,
        currency: currency || 'DKK',
        customer: {
          email,
          firstName: customerDetails?.firstName,
          lastName: customerDetails?.lastName,
          phone: customerDetails?.phone
        },
        orderLines: [
          {
            ordertext: validatedIsInstallment
              ? `Cap Order (1st Installment) : ${orderNumber}`
              : `Cap Order : ${orderNumber}`,
            amount: chargeAmount,
            quantity: 1
          }
        ],
        acceptUrl: `${clientUrl}/success?session_id=${tempOrderId}&invoice=${tempOrderId}&gateway=flatpay`,
        cancelUrl: `${clientUrl}/cancel?gateway=flatpay`
      });

      return res.json({
        id: chargeSession.id,
        url: chargeSession.url,
        sessionId: chargeSession.id,
        gateway: 'flatpay'
      });
    }

    // 🌟 STRIPE GATEWAY
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: email,
      metadata: {
        tempOrderId: tempOrderId,
        orderNumber: orderNumber || ''
      },
      line_items: [
        {
          price_data: {
            currency: (currency || "dkk").toLowerCase(),
            product_data: {
              name: validatedIsInstallment ? `Cap Order (1st Installment) : ${orderNumber}` : `Cap Order : ${orderNumber}`,
            },
            unit_amount: Math.round(chargeAmount * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      locale: "da",
      success_url: `${clientUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/cancel`,
    });

    res.json({
      id: session.id,
      url: session.url,
      sessionId: session.id,
      gateway: 'stripe'
    });
  } catch (err) {
    console.error("Error creating checkout session:", err);
    res.status(500).json({ error: err.message });
  }
};

/**
 * Pay installment link
 */
const payInstallment = async (req, res) => {
  const { orderId, installmentIndex, frontendUrl } = req.query;

  try {
    const order = await prisma.order.findUnique({ where: { id: parseInt(orderId) } });
    if (!order || !order.installmentDetails) {
      return res.status(404).send(renderStyledMessagePage({
        title: 'Ikke fundet',
        heading: 'Ordre eller afdragsordning ikke fundet',
        message: 'Den efterspurgte ordre eller afdragsordning kunne desværre ikke findes i systemet.',
        buttonText: 'Tilbage til forsiden',
        buttonUrl: 'https://studentlife.dk',
        isSuccess: false
      }));
    }

    let details = order.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { details = {}; }
    }

    const idx = parseInt(installmentIndex);
    const installment = details && Array.isArray(details.installments) ? details.installments[idx] : null;

    if (!installment) {
      return res.status(404).send(renderStyledMessagePage({
        title: 'Ikke fundet',
        heading: 'Rate ikke fundet',
        message: 'Den efterspurgte rate kunne ikke findes på denne ordre.',
        buttonText: 'Tilbage til forsiden',
        buttonUrl: clientUrl || 'https://studentlife.dk',
        isSuccess: false
      }));
    }

    // Determine the exact clientUrl matching non-installment checkout
    let clientUrl = frontendUrl || (details && details.frontendUrl) || process.env.FRONTEND_URL || process.env.FRONTEND_BASE_URL;

    if (!clientUrl && req.headers.origin) {
      clientUrl = req.headers.origin;
    }

    if (!clientUrl && req.headers.referer) {
      const ref = req.headers.referer;
      if (!ref.includes('mail.') && !ref.includes('google.') && !ref.includes('outlook.') && !ref.includes('yahoo.')) {
        try {
          clientUrl = new URL(ref).origin;
        } catch (e) { }
      }
    }

    if (!clientUrl) {
      const host = (req.headers['x-forwarded-host'] || req.get('host') || '').toLowerCase();
      if (host.includes('localhost') || host.includes('127.0.0.1')) {
        clientUrl = 'http://localhost:5173/devstudentlife';
      } else if (host.includes('dev')) {
        clientUrl = 'https://studenterhue.studentlife.dk/devstudentlife';
      } else {
        clientUrl = 'https://studenterhue.studentlife.dk/studentlife';
      }
    }

    clientUrl = clientUrl || 'https://studenterhue.studentlife.dk/studentlife';
    if (typeof clientUrl === 'string') {
      if (clientUrl.endsWith('/')) {
        clientUrl = clientUrl.slice(0, -1);
      }
      if (!clientUrl.includes('/devstudentlife') && !clientUrl.includes('/studentlife')) {
        clientUrl = `${clientUrl}/devstudentlife`;
      }
    }

    if (installment.status === 'Paid') {
      if (clientUrl) {
        return res.redirect(303, `${clientUrl}/installment-success?order_id=${order.id}&installment_index=${idx}&status=already_paid`);
      }
      return res.status(200).send(renderStyledMessagePage({
        title: 'Rate allerede betalt',
        heading: 'Denne rate er allerede betalt',
        message: `Rate <strong>${installment.label || (idx + 1) + '. rate'}</strong> for ordre <strong>${order.orderNumber}</strong> er allerede registreret som betalt.`,
        buttonText: 'Tilbage til butikken',
        buttonUrl: clientUrl || 'https://studentlife.dk',
        isSuccess: true
      }));
    }

    const isFlatpay = flatpayService.isFlatpayActive();

    // 🌟 FLATPAY / FRISBII INSTALLMENT PAYMENT
    if (isFlatpay) {
      const installmentHandle = `inst_${order.id}_${idx}_${Date.now()}`;
      const chargeSession = await flatpayService.createChargeSession({
        handle: installmentHandle,
        amount: parseFloat(installment.amount || 0),
        currency: order.currency || 'DKK',
        customer: {
          email: order.customerEmail,
          firstName: order.customerDetails?.firstName || '',
          lastName: order.customerDetails?.lastName || '',
          phone: order.customerDetails?.phone || ''
        },
        orderLines: [
          {
            ordertext: `Cap Order : ${order.orderNumber} - ${installment.label}`,
            amount: parseFloat(installment.amount || 0),
            quantity: 1
          }
        ],
        acceptUrl: `${clientUrl}/installment-success?order_id=${order.id}&installment_index=${idx}&session_id=${installmentHandle}&gateway=flatpay`,
        cancelUrl: `${clientUrl}/cancel?gateway=flatpay`
      });

      return res.redirect(303, chargeSession.url);
    }

    // 🌟 STRIPE INSTALLMENT PAYMENT
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: order.customerEmail,
      metadata: {
        type: 'installment_payment',
        orderId: order.id.toString(),
        installmentIndex: idx.toString(),
        orderNumber: order.orderNumber || ''
      },
      line_items: [
        {
          price_data: {
            currency: (order.currency || "dkk").toLowerCase(),
            product_data: {
              name: `Cap Order : ${order.orderNumber} - ${installment.label}`,
            },
            unit_amount: Math.round(parseFloat(installment.amount || 0) * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      locale: "da",
      success_url: `${clientUrl}/installment-success?order_id=${order.id}&installment_index=${idx}&session_id={CHECKOUT_SESSION_ID}&gateway=stripe`,
      cancel_url: `${clientUrl}/cancel`,
    });

    res.redirect(303, session.url);
  } catch (err) {
    console.error("Error creating installment payment session:", err);
    res.status(500).send("Der opstod en fejl: " + (err.message || 'Ukendt fejl'));
  }
};

/**
 * Retrieve session details (Supports Stripe session IDs, Frisbii IDs, invoice handles, and TempOrder handles)
 */
const getSessionDetails = async (req, res) => {
  const { session_id, invoice, id } = req.query;
  const targetId = session_id || invoice || id;

  if (!targetId) {
    return res.status(400).json({ error: "Missing session_id or invoice parameter" });
  }

  try {
    // 1. Check if targetId is an existing order number or installment handle
    let existingOrder = await prisma.order.findFirst({
      where: {
        OR: [
          { orderNumber: targetId },
          ...(targetId.startsWith('inst_') ? [{ id: parseInt(targetId.split('_')[1]) || 0 }] : [])
        ]
      }
    });

    // 2. Check if targetId is in TempOrder
    const tempOrders = await prisma.$queryRaw`SELECT * FROM TempOrder WHERE id = ${targetId}`;
    let tempOrderData = null;
    if (tempOrders && tempOrders.length > 0) {
      try {
        tempOrderData = typeof tempOrders[0].orderData === 'string'
          ? JSON.parse(tempOrders[0].orderData)
          : tempOrders[0].orderData;
      } catch (e) { }
    }

    // 3. If it looks like a Stripe checkout session ID (starts with cs_test_ or cs_live_)
    if (targetId.startsWith('cs_test_') || targetId.startsWith('cs_live_')) {
      const session = await stripe.checkout.sessions.retrieve(targetId, {
        expand: ["line_items", "payment_intent.payment_method"],
      });
      return res.json({ ...session, purchase_confirmed: isConfirmedPayment('stripe', session), analytics_owner: 'server' });
    }

    // 4. Try looking up in Frisbii API (as invoice or charge handle)
    const frisbiiInvoice = await flatpayService.getInvoice(targetId);
    const frisbiiCharge = frisbiiInvoice ? null : await flatpayService.getCharge(targetId);
    const invoiceData = frisbiiInvoice || frisbiiCharge;

    if (invoiceData) {
      // If invoice is settled/authorized and order is still in TempOrder, finalize now as a safety net
      if (isConfirmedPayment('frisbii', invoiceData) && tempOrderData) {
        try {
          const created = await processSuccessfulCapOrder(targetId, tempOrderData);
          if (created) existingOrder = created;
        } catch (finalizeErr) {
          console.error("Error finalizing order in getSessionDetails:", finalizeErr);
        }
      }

      const amountTotal = invoiceData.amount || Math.round((tempOrderData?.finalPrice || 0) * 100);
      const currency = (invoiceData.currency || tempOrderData?.currency || 'DKK').toLowerCase();
      const customerEmail = invoiceData.customer?.email || tempOrderData?.email || tempOrderData?.customerDetails?.email || '';
      // After the webhook finalizes the order, TempOrder is gone. Resolve the real order number
      // (CAP-...) instead of returning the payment UUID, which the customer and tracking would see.
      let orderNumber = tempOrderData?.orderNumber || existingOrder?.orderNumber || null;
      if (!orderNumber) {
        const receipt = await prisma.paymentReceiptLog.findFirst({
          where: { transactionId: targetId, orderType: 'CAP_ORDER' },
          select: { orderNumber: true },
        }).catch(() => null);
        orderNumber = receipt?.orderNumber || targetId;
      }

      return res.json({
        id: targetId,
        payment_status: isConfirmedPayment('frisbii', invoiceData) ? 'paid' : 'unpaid',
        purchase_confirmed: isConfirmedPayment('frisbii', invoiceData),
        analytics_owner: 'server',
        customer_email: customerEmail,
        amount_total: amountTotal,
        currency: currency,
        metadata: {
          orderNumber: orderNumber,
          packageName: tempOrderData?.packageName || 'Standard'
        },
        line_items: {
          data: (invoiceData.order_lines && invoiceData.order_lines.length > 0)
            ? invoiceData.order_lines.map(line => ({
              id: line.id || '1',
              description: line.ordertext || `Cap Order : ${orderNumber}`,
              quantity: line.quantity || 1,
              amount_total: line.amount || amountTotal
            }))
            : [
              {
                id: '1',
                description: `Cap Order : ${orderNumber}`,
                quantity: 1,
                amount_total: amountTotal
              }
            ]
        }
      });
    }

    // 5. Fallback with TempOrder data if found
    if (tempOrderData) {
      const orderNumber = tempOrderData.orderNumber || targetId;
      const amountTotal = Math.round((tempOrderData.finalPrice || 0) * 100);
      return res.json({
        id: targetId,
        payment_status: 'unpaid',
        purchase_confirmed: false,
        analytics_owner: 'server',
        customer_email: tempOrderData.email || tempOrderData.customerDetails?.email || '',
        amount_total: amountTotal,
        currency: (tempOrderData.currency || 'DKK').toLowerCase(),
        metadata: {
          orderNumber: orderNumber,
          packageName: tempOrderData.packageName || 'Standard'
        },
        line_items: {
          data: [
            {
              id: '1',
              description: `Cap Order : ${orderNumber}`,
              quantity: 1,
              amount_total: amountTotal
            }
          ]
        }
      });
    }

    // 6. Fallback with Existing Order data if found
    if (existingOrder) {
      return res.json({
        id: targetId,
        payment_status: 'unknown',
        purchase_confirmed: false,
        analytics_owner: 'server',
        customer_email: existingOrder.customerEmail,
        amount_total: Math.round(existingOrder.totalPrice * 100),
        currency: (existingOrder.currency || 'DKK').toLowerCase(),
        metadata: {
          orderNumber: existingOrder.orderNumber,
          packageName: existingOrder.packageName
        },
        line_items: {
          data: [
            {
              id: '1',
              description: `Cap Order : ${existingOrder.orderNumber}`,
              quantity: 1,
              amount_total: Math.round(existingOrder.totalPrice * 100)
            }
          ]
        }
      });
    }

    // 7. Last resort fallback to Stripe
    const session = await stripe.checkout.sessions.retrieve(targetId, {
      expand: ["line_items", "payment_intent.payment_method"],
    });
    return res.json({ ...session, purchase_confirmed: isConfirmedPayment('stripe', session), analytics_owner: 'server' });
  } catch (err) {
    console.error("Error in getSessionDetails:", err);
    res.status(500).json({ error: err.message });
  }
};

/**
 * Frisbii / Flatpay Webhook Handler
 */
const frisbiiWebhook = async (req, res) => {
  try {
    const payload = req.body;
    console.log("🔔 Frisbii webhook received:", payload?.event_type, payload?.id, payload?.invoice);

    if (!payload || !payload.event_type) {
      return res.status(400).send("Bad Request: Missing payload");
    }

    if (!flatpayService.verifyWebhookSignature(payload)) return res.status(400).send('Invalid signature');

    const { event_type, invoice } = payload;

    if (event_type === "invoice_settled") {
      if (!invoice) {
        return res.json({ received: true });
      }

      // Check if this is a Webshop Order
      if (invoice.startsWith("WS-") || invoice.startsWith("ws_")) {
        const { handleWebshopCheckoutSuccess } = require('./webshop.controller');
        const tempOrders = await prisma.$queryRaw`SELECT * FROM TempOrder WHERE id = ${invoice}`;
        if (tempOrders && tempOrders.length > 0) {
          const rawData = tempOrders[0].orderData;
          const orderData = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;

          await handleWebshopCheckoutSuccess({
            id: invoice,
            amount_total: Math.round((orderData.totalAmount || 0) * 100),
            currency: (orderData.currency || 'dkk').toLowerCase(),
            customer_details: {
              email: orderData.customerDetails?.email,
              name: `${orderData.customerDetails?.firstName || ''} ${orderData.customerDetails?.lastName || ''}`.trim(),
              phone: orderData.customerDetails?.phone,
              address: orderData.shippingAddress
            },
            metadata: {
              isWebshop: 'true',
              orderNumber: orderData.orderNumber || invoice,
              customerEmail: orderData.customerDetails?.email,
              customerName: `${orderData.customerDetails?.firstName || ''} ${orderData.customerDetails?.lastName || ''}`.trim(),
              customerPhone: orderData.customerDetails?.phone,
              customerAddress: JSON.stringify(orderData.shippingAddress || {}),
              cartItems: JSON.stringify(orderData.cartItems || [])
            }
          });

          await prisma.$executeRaw`DELETE FROM TempOrder WHERE id = ${invoice}`.catch(() => { });
        }
        return res.json({ received: true });
      }

      // Check if this is an Installment payment
      if (invoice.startsWith("inst_")) {
        const parts = invoice.split('_');
        const orderId = parseInt(parts[1]);
        const installmentIndex = parseInt(parts[2]);
        if (!isNaN(orderId) && !isNaN(installmentIndex)) {
          await processSuccessfulInstallmentPayment(orderId, installmentIndex);
        }
        return res.json({ received: true });
      }

      // Cap Configurator Order
      await processSuccessfulCapOrder(invoice);
    }

    return res.json({ received: true });
  } catch (error) {
    console.error("❌ Error in Frisbii webhook handler:", error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Stripe Webhook Handler (Preserved, with automatic Frisbii routing fallback)
 */
const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];

  // If no stripe-signature header, check if it's a Frisbii webhook sent to /api/webhook
  if (!sig) {
    let bodyJson = null;
    try {
      const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
      bodyJson = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) { }
    if (bodyJson && (bodyJson.event_type || bodyJson.signature)) {
      req.body = bodyJson;
      return frisbiiWebhook(req, res);
    }
    return res.status(400).send("Webhook Error: Missing signature");
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    console.log("✅ Stripe Webhook verified");
  } catch (err) {
    console.error("❌ Stripe Webhook error:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    const session = event.data.object;
    if (!isConfirmedPayment('stripe', session)) return res.json({ received: true });

    if (session.metadata && session.metadata.isWebshop === 'true') {
      const { handleWebshopCheckoutSuccess } = require('./webshop.controller');
      await handleWebshopCheckoutSuccess(session);
      return res.json({ received: true });
    }

    if (session.metadata?.type === 'installment_payment') {
      const orderId = parseInt(session.metadata.orderId);
      const installmentIndex = parseInt(session.metadata.installmentIndex);
      if (!isNaN(orderId) && !isNaN(installmentIndex)) {
        await processSuccessfulInstallmentPayment(orderId, installmentIndex);
      }
      return res.json({ received: true });
    }

    const tempOrderId = session.metadata?.tempOrderId;
    if (tempOrderId) {
      await processSuccessfulCapOrder(tempOrderId);
    }
  }

  res.json({ received: true });
};


const emailTester = async (req, res) => {
  const {
    customerDetails,
    selectedOptions,
    totalPrice,
    currency,
    orderNumber,
    orderDate,
    email,
    packageName,
    program
  } = req.body;



  try {
    // const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);





    // Send emails


    await sendCapEmail(
      {
        body: {
          customerDetails: customerDetails,
          selectedOptions: selectedOptions,
          totalPrice: totalPrice,
          currency: currency,
          orderNumber: orderNumber,
          orderDate: orderDate,
          email: email,
          packageName: packageName,
          program: program
        }
      },
      { status: () => ({ json: () => { } }) }
    );



    res.json({ received: true });
  } catch (err) {
    console.error("Webhook error:", err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
};


const createInstallmentOrder = async (req, res) => {
  try {
    const {
      customerDetails,
      selectedOptions,
      totalPrice,
      currency = 'DKK',
      orderDate,
      orderNumber,
      email,
      packageName,
      program,
      capImages,
      installmentPlanId,
      installmentDetails,
    } = req.body;

    if (!email || !customerDetails) {
      return res.status(400).json({ message: 'Customer details and email are required.' });
    }

    // Find or create customer
    let customer = await prisma.customer.findUnique({ where: { email } });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          name: `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim() || email,
          email,
          phone: customerDetails.phone || null,
          school: customerDetails.Skolenavn || null,
        },
      });
    }

    const stringifyIfObject = (val) => {
      if (val === null || val === undefined) return null;
      return typeof val === 'object' ? JSON.stringify(val) : String(val);
    };

    const defaultStatus = await prisma.orderStatus.findFirst({ where: { isActive: true } });

    const order = await prisma.order.create({
      data: {
        orderNumber: orderNumber || `CAP-${Date.now()}`,
        customerEmail: email,
        customerDetails: stringifyIfObject(customerDetails) || '{}',
        selectedOptions: stringifyIfObject(selectedOptions) || '{}',
        totalPrice: parseFloat(totalPrice) || 0,
        currency,
        orderDate: orderDate ? new Date(orderDate) : new Date(),
        status: defaultStatus ? defaultStatus.name.toUpperCase().replace(/\s+/g, '_') : 'PENDING',
        statusId: defaultStatus?.id || null,
        packageName: packageName || null,
        program: program || null,
        customerId: customer.id,
        capImages: stringifyIfObject(capImages),
        installmentPlanId: installmentPlanId ? parseInt(installmentPlanId) : null,
        installmentDetails: stringifyIfObject(installmentDetails),
      },
    });

    // Cancel pending marketing SMS campaigns now that installment order is confirmed
    if (customer && customer.id) {
      const { cancelPendingCampaignMessages } = require('../services/sms.service');
      await cancelPendingCampaignMessages(customer.id).catch(err => {
        console.error("Failed to cancel pending campaign messages after installment order:", err);
      });
    }

    // Send confirmation email
    try {
      await sendCapEmail(
        {
          body: {
            customerDetails: order.customerDetails,
            selectedOptions: order.selectedOptions,
            totalPrice: order.totalPrice,
            currency: order.currency,
            orderNumber: order.orderNumber,
            orderDate: order.orderDate,
            email: order.customerEmail,
            packageName: order.packageName,
            program: order.program,
            capImages: order.capImages,
            installmentDetails: order.installmentDetails,
          },
        },
        { status: () => ({ json: () => { } }) }
      );
    } catch (emailErr) {
      console.error("Installment order email trigger failed:", emailErr);
    }

    res.status(201).json({
      success: true,
      message: "Afdragsordre oprettet succesfuldt",
      orderId: order.id,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    console.error("Error creating installment order:", err);
    res.status(500).json({ message: err.message || "Failed to create installment order" });
  }
};


/**
 * Retrieve installment status & history for an order (Used by InstallmentSuccessScreen)
 */
const getInstallmentStatus = async (req, res) => {
  const { order_id, orderId, installment_index, installmentIndex, session_id } = req.query;
  const targetOrderId = order_id || orderId;
  const targetIndex = installment_index !== undefined ? installment_index : installmentIndex;

  try {
    let order = null;

    if (targetOrderId) {
      order = await prisma.order.findUnique({
        where: { id: parseInt(targetOrderId) }
      });
    } else if (session_id && session_id.startsWith('inst_')) {
      const parts = session_id.split('_');
      const parsedId = parseInt(parts[1]);
      if (!isNaN(parsedId)) {
        order = await prisma.order.findUnique({
          where: { id: parsedId }
        });
      }
    }

    if (!order) {
      return res.status(404).json({ success: false, message: "Ordren blev ikke fundet" });
    }

    let details = order.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { details = {}; }
    }

    let custDetails = order.customerDetails;
    if (typeof custDetails === 'string') {
      try { custDetails = JSON.parse(custDetails); } catch (e) { custDetails = {}; }
    }

    const customerName = custDetails?.firstName
      ? `${custDetails.firstName} ${custDetails.lastName || ''}`.trim()
      : 'Kunde';

    const installments = (details && Array.isArray(details.installments)) ? details.installments : [];
    const idx = parseInt(targetIndex);
    const currentInstallment = !isNaN(idx) && installments[idx] ? installments[idx] : null;

    let totalPaid = 0;
    installments.forEach(inst => {
      if (inst.status === 'Paid') {
        totalPaid += parseFloat(inst.amount || 0);
      }
    });

    const totalPrice = parseFloat(order.totalPrice || 0);
    const remainingAmount = Math.max(0, totalPrice - totalPaid);

    return res.json({
      success: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
      customerEmail: order.customerEmail,
      customerName,
      totalPrice,
      currency: order.currency || 'DKK',
      currentInstallment,
      installmentIndex: idx,
      totalPaid,
      remainingAmount,
      installments
    });
  } catch (err) {
    console.error("Error in getInstallmentStatus:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};


module.exports = {
  workflowStatusChange, sendCapEmail, stripePayment, getSessionDetails, stripeWebhook, frisbiiWebhook, processSuccessfulCapOrder, processSuccessfulInstallmentPayment, getInstallmentStatus, emailTester, createInstallmentOrder, payInstallment,
  capOrderEmail, capOrderAdminEmail, factoryOrderEmail, createEmailTransporter,
  buildInstallmentPaymentRequestEmail, sendInstallmentConfirmationEmail
};
