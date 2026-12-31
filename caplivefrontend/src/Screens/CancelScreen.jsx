import React, { useEffect } from "react";
import { pushEvent } from "../lib/tracking";
import { XCircle, ShoppingCart, RefreshCw } from "lucide-react";
import { getDesignUrl } from "../lib/designUrl";

const CancelScreen = ({ handleResetModal, onClose }) => {
  const designUrl = getDesignUrl();
  useEffect(() => { pushEvent('checkout_cancelled', { reason: 'payment_cancelled' }); }, []);
  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-6 py-12 bg-[#f7f7f7]">
      <div className="max-w-lg w-full text-center bg-white rounded-[28px] border border-[#aeaeae] shadow-[0_4px_40px_rgba(0,0,0,0.10)] p-8">
        {/* Cancel Icon */}
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-red-50 rounded-full">
            <XCircle className="w-16 h-16 text-red-500" />
          </div>
        </div>

        {/* Header */}
        <h2 className="text-2xl font-bold text-gray-900 mb-3">
          Betaling annulleret
        </h2>
        
        {/* Description */}
        <p className="text-gray-600 mb-8 text-sm sm:text-base leading-relaxed">
          Din betaling blev desværre ikke gennemført. Hvis dette var en fejl, kan du prøve at gennemføre betalingen igen, eller gå tilbage til vores butik for at fortsætte med at handle.
        </p>

        {/* Actions */}
        <div className="flex flex-wrap justify-center gap-3">
          {designUrl && (
            <a
              href={designUrl}
              className="flex items-center justify-center px-8 py-3.5 bg-gradient-to-b from-[#198387] to-[#053638] border border-[#aeaeae] rounded-[18px] text-white font-bold hover:brightness-110 transition duration-200"
            >
              <RefreshCw className="w-5 h-5 mr-2" />
              Fortsæt med din hue
            </a>
          )}
          <button
            onClick={() => {
              handleResetModal?.();
              window.location.href = "https://studentlife.dk";
              onClose?.();
            }}
            className="flex items-center justify-center px-8 py-3.5 bg-gradient-to-b from-[#198387] to-[#053638] border border-[#aeaeae] rounded-[18px] text-white font-bold hover:brightness-110 transition duration-200"
          >
            <ShoppingCart className="w-5 h-5 mr-2" />
            Tilbage til butikken
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelScreen;
