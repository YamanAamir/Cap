const fs = require('fs');
const path = require('path');

const GLS_LABELS_DIR = path.join(__dirname, '../../public/exports/gls-labels');

const getGlsConfig = () => ({
  apiUrl: process.env.GLS_API_URL || 'https://api.gls.dk/ws/DK/V1/CreateShipment',
  shopFinderUrl: process.env.GLS_SHOP_FINDER_URL || 'https://www.gls.dk/webservices_v4/wsShopFinder.asmx',
  userName: process.env.GLS_USERNAME || '',
  password: process.env.GLS_PASSWORD || '',
  customerId: process.env.GLS_CUSTOMER_ID || '',
  contactId: process.env.GLS_CONTACT_ID || '',
  defaultWeightKg: parseFloat(process.env.GLS_DEFAULT_WEIGHT_KG || '3'),
  labelFormat: process.env.GLS_LABEL_FORMAT || 'PDF',
  labelSize: process.env.GLS_LABEL_SIZE || 'A6',
  sender: {
    Name1: process.env.GLS_SENDER_NAME || '',
    Street1: process.env.GLS_SENDER_STREET || '',
    CountryNum: process.env.GLS_SENDER_COUNTRY_NUM || '208',
    ZipCode: process.env.GLS_SENDER_ZIP || '',
    City: process.env.GLS_SENDER_CITY || '',
    Contact: process.env.GLS_SENDER_CONTACT || process.env.GLS_SENDER_NAME || '',
    Email: process.env.GLS_SENDER_EMAIL || '',
    Phone: process.env.GLS_SENDER_PHONE || '',
    Mobile: process.env.GLS_SENDER_PHONE || '',
  },
});

const validateGlsConfig = (cfg) => {
  const missing = [];
  if (!cfg.userName) missing.push('GLS_USERNAME');
  if (!cfg.password) missing.push('GLS_PASSWORD');
  if (!cfg.customerId) missing.push('GLS_CUSTOMER_ID');
  if (!cfg.contactId) missing.push('GLS_CONTACT_ID');
  if (!cfg.sender.Name1) missing.push('GLS_SENDER_NAME');
  if (!cfg.sender.Street1) missing.push('GLS_SENDER_STREET');
  if (!cfg.sender.ZipCode) missing.push('GLS_SENDER_ZIP');
  if (!cfg.sender.City) missing.push('GLS_SENDER_CITY');
  if (missing.length > 0) {
    throw new Error(`Missing required GLS environment variables in .env: ${missing.join(', ')}`);
  }
};

const resolveGlsCountry = (countryRaw) => {
  const normalized = String(countryRaw || 'Denmark').trim().toLowerCase();
  if (normalized === 'denmark' || normalized === 'danmark' || normalized === 'dk') {
    return { code: 'DK', num: '208', label: 'Denmark' };
  }
  if (normalized === 'grønland' || normalized === 'gronland' || normalized === 'greenland' || normalized === 'gl') {
    return { code: 'GL', num: '304', label: 'Greenland' };
  }
  return null;
};

const formatShipmentDate = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
};

const buildGlsTrackingUrl = (trackingNumber) => {
  if (!trackingNumber) return '';
  return `https://gls-group.com/DK/da/find-pakke?match=${encodeURIComponent(trackingNumber)}`;
};

const saveLabelToDisk = (orderNumber, trackingNumber, labelBase64) => {
  if (!labelBase64) return null;
  try {
    if (!fs.existsSync(GLS_LABELS_DIR)) {
      fs.mkdirSync(GLS_LABELS_DIR, { recursive: true });
    }
    const safeOrder = String(orderNumber || 'order').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeTrack = String(trackingNumber || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `GLS-${safeOrder}-${safeTrack}.pdf`;
    const filePath = path.join(GLS_LABELS_DIR, fileName);
    fs.writeFileSync(filePath, Buffer.from(labelBase64, 'base64'));
    return fileName;
  } catch (err) {
    console.error('Failed to save GLS label PDF to disk:', err.message);
    return null;
  }
};

const createShipmentForOrder = async (order, customerDetails = {}) => {
  const cfg = getGlsConfig();
  validateGlsConfig(cfg);
  const countryInfo = resolveGlsCountry(customerDetails.country || 'Denmark');
  if (!countryInfo) {
    throw new Error(`GLS Denmark integration only supports Denmark and Greenland orders (got "${customerDetails.country || 'Unknown'}").`);
  }

  const fullName = `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim() || 'Customer';
  const phone = String(customerDetails.phone || '').trim();
  const email = String(order.customerEmail || customerDetails.email || '').trim();
  const parcelShopId = String(customerDetails.parcelShopId || customerDetails.glsParcelShopId || '').trim();
  const isBusiness = Boolean(customerDetails.deliverToSchool);

  const deliveryName1 = isBusiness && customerDetails.schoolName
    ? String(customerDetails.schoolName).trim()
    : fullName;

  const services = {};
  let serviceType = 'Business';
  if (parcelShopId) {
    services.ShopDelivery = parcelShopId;
    serviceType = 'Pakkeshop';
  } else if (!isBusiness) {
    services.PrivateDelivery = 'Y';
    serviceType = 'PrivateDelivery';
  }

  const payload = {
    UserName: cfg.userName,
    Password: cfg.password,
    Customerid: cfg.customerId,
    Contactid: cfg.contactId,
    ShipmentDate: formatShipmentDate(new Date()),
    Reference: String(order.orderNumber || order.id),
    System: 'StudentLife',
    LabelSize: cfg.labelSize,
    LabelFormat: cfg.labelFormat,
    Addresses: {
      Pickup: cfg.sender,
      Delivery: {
        Name1: deliveryName1,
        Street1: String(customerDetails.address || '').trim(),
        CountryNum: countryInfo.num,
        ZipCode: String(customerDetails.postalCode || '').trim(),
        City: String(customerDetails.city || '').trim(),
        Contact: fullName,
        Email: email,
        Phone: phone,
        Mobile: phone,
      },
    },
    Parcels: [
      {
        Weight: cfg.defaultWeightKg,
        Reference: String(order.orderNumber || order.id),
        Comment: parcelShopId ? `Pakkeshop ${parcelShopId}` : (isBusiness ? 'Skole/Erhverv' : ''),
      },
    ],
  };

  if (Object.keys(services).length > 0) {
    payload.Services = services;
  }

  const response = await fetch(cfg.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  let data = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(`GLS API returned non-JSON response (${response.status}): ${rawText.slice(0, 300)}`);
  }

  if (!response.ok) {
    const errMsg = data?.Message || data?.ErrorMessage || data?.message || rawText.slice(0, 300);
    throw new Error(`GLS API error (${response.status}): ${errMsg}`);
  }

  if (data?.ErrorCode && Number(data.ErrorCode) !== 0) {
    throw new Error(`GLS API error (${data.ErrorCode}): ${data.ErrorMessage || 'Unknown GLS error'}`);
  }

  const parcel = Array.isArray(data?.Parcels) && data.Parcels.length > 0 ? data.Parcels[0] : {};
  const trackingNumber = String(
    parcel?.ParcelNumber || data?.ParcelNumber || parcel?.TrackingNumber || data?.ShipmentNumber || ''
  ).trim();
  const labelBase64 = String(
    data?.PDF || data?.Label || (Array.isArray(data?.Labels) ? data.Labels[0] : '') || ''
  ).trim();

  if (!trackingNumber && !labelBase64) {
    throw new Error(`GLS API did not return a tracking number or PDF label: ${rawText.slice(0, 300)}`);
  }

  const fileName = saveLabelToDisk(order.orderNumber, trackingNumber, labelBase64);

  return {
    shipmentId: data?.ShipmentId || parcel?.ParcelNumber || trackingNumber,
    trackingNumber,
    trackingUrl: buildGlsTrackingUrl(trackingNumber),
    labelBase64,
    labelFileName: fileName || `GLS-${order.orderNumber || order.id}-${trackingNumber || 'label'}.pdf`,
    serviceType,
    parcelShopId: parcelShopId || null,
    parcelShopName: customerDetails.parcelShopName || null,
    countryCode: countryInfo.code,
    weightKg: cfg.defaultWeightKg,
    labelFormat: `${cfg.labelFormat} ${cfg.labelSize}`,
    createdAt: new Date().toISOString(),
  };
};

const extractXmlTag = (xml, tag) => {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? match[1].trim() : '';
};

const escapeXml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const searchParcelShops = async ({ street = '', zipcode = '', countryCode = 'DK', amount = 8 } = {}) => {
  const cfg = getGlsConfig();
  const cleanZip = String(zipcode || '').trim();
  if (!cleanZip) return [];

  const soapBody = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <SearchNearestParcelShops xmlns="http://gls.dk/webservices/">
      <street>${escapeXml(street)}</street>
      <zipcode>${escapeXml(cleanZip)}</zipcode>
      <countryIso3166A2>${escapeXml(countryCode)}</countryIso3166A2>
      <Amount>${Number(amount) || 8}</Amount>
    </SearchNearestParcelShops>
  </soap:Body>
</soap:Envelope>`;

  const response = await fetch(cfg.shopFinderUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: '"http://gls.dk/webservices/SearchNearestParcelShops"',
    },
    body: soapBody,
  });

  const xml = await response.text();
  if (!response.ok) {
    throw new Error(`GLS ParcelShop lookup failed (${response.status})`);
  }

  const shops = [];
  const blockRegex = /<PakkeshopData>([\s\S]*?)<\/PakkeshopData>/gi;
  let match;
  while ((match = blockRegex.exec(xml)) !== null) {
    const block = match[1];
    const id = extractXmlTag(block, 'Number');
    const companyName = extractXmlTag(block, 'CompanyName');
    const streetName = extractXmlTag(block, 'Streetname');
    const zipCode = extractXmlTag(block, 'ZipCode');
    const cityName = extractXmlTag(block, 'CityName');
    if (id && companyName) {
      shops.push({
        id,
        companyName,
        streetName,
        zipCode,
        cityName,
        countryCode,
      });
    }
  }
  return shops;
};

const buildGlsShippingNotificationEmail = ({ order, customerDetails = {}, glsData = {} }) => {
  const firstName = customerDetails.firstName || 'Kunde';
  const trackingNumber = glsData.trackingNumber || '';
  const trackingUrl = glsData.trackingUrl || buildGlsTrackingUrl(trackingNumber);
  const pakkeshopLine = glsData.parcelShopName
    ? `<p style="margin:0 0 12px 0; font-size:15px; color:#334155;"><strong>Afhentningssted (GLS Pakkeshop):</strong> ${glsData.parcelShopName} (ID: ${glsData.parcelShopId})</p>`
    : '';

  const html = `
  <!DOCTYPE html>
  <html lang="da">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
  <body style="margin:0; padding:0; background-color:#f4f6f8; font-family:Arial, Helvetica, sans-serif; color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f6f8; padding:30px 15px;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.06);">
            <tr>
              <td style="background:#073f41; padding:24px 30px; text-align:center;">
                <h1 style="margin:0; color:#ffffff; font-size:22px; letter-spacing:1px;">STUDENT LIFE</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 30px;">
                <h2 style="margin:0 0 16px 0; font-size:20px; color:#0f172a;">Hej ${firstName},</h2>
                <p style="margin:0 0 16px 0; font-size:15px; line-height:1.6; color:#334155;">
                  Gode nyheder! Din ordre <strong>#${order.orderNumber}</strong> er nu afsendt med <strong>GLS</strong>.
                </p>
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:18px; margin:20px 0;">
                  <p style="margin:0 0 8px 0; font-size:14px; color:#64748b; text-transform:uppercase; font-weight:bold;">GLS Trackingnummer</p>
                  <p style="margin:0 0 12px 0; font-size:18px; font-weight:bold; color:#073f41; font-family:monospace;">${trackingNumber}</p>
                  ${pakkeshopLine}
                </div>
                ${trackingUrl ? `
                <p style="margin:24px 0; text-align:center;">
                  <a href="${trackingUrl}" target="_blank" style="display:inline-block; background:#073f41; color:#ffffff; text-decoration:none; font-weight:bold; font-size:15px; padding:14px 28px; border-radius:8px;">
                    Spor din pakke hos GLS
                  </a>
                </p>` : ''}
                <p style="margin:20px 0 0 0; font-size:14px; line-height:1.6; color:#64748b;">
                  Har du spørgsmål til din levering, er du altid velkommen til at kontakte os på <a href="mailto:info@studentlife.dk" style="color:#073f41;">info@studentlife.dk</a>.
                </p>
                <p style="margin:16px 0 0 0; font-size:14px; color:#334155;">
                  Venlig hilsen,<br/>
                  <strong>Student Life ApS</strong>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;

  return {
    subject: `Din ordre #${order.orderNumber} er afsendt med GLS`,
    html,
  };
};

module.exports = {
  GLS_LABELS_DIR,
  getGlsConfig,
  resolveGlsCountry,
  buildGlsTrackingUrl,
  createShipmentForOrder,
  searchParcelShops,
  buildGlsShippingNotificationEmail,
};
