// Fixes the cap turning yellow on some computers (seen on a client's Mac, see README.md).
//
// With clustered lighting, PlayCanvas (2.24 - 2.26 beta) stores a light's blue value and its cone
// flags together in one 32-bit float. The flags are so small that the float is "denormal", and some
// graphics chips read denormal floats as 0. Blue is lost and every white light becomes yellow.
// Setting one unused flag bit makes it a normal float, so blue survives. Nothing else changes.
(function () {
    var proto = window.pc && pc.Light && pc.Light.prototype;
    if (!proto || !proto.updateClusterData || proto.blueLightFix) return;
    proto.blueLightFix = true;

    var original = proto.updateClusterData;
    proto.updateClusterData = function (updateColor, updateAngles) {
        original.call(this, updateColor, updateAngles);
        // The shader reads only bits 0 and 1 of this value.
        if (this.clusteredData16) this.clusteredData16[3] |= 0x4000;
    };
})();
