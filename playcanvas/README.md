# PlayCanvas: yellow cap fix

The 3D cap runs in PlayCanvas projects that are not in this repository, so this script has to be
added there by hand.

## Problem

On some computers the inside of the cap, with the customer's photo, turns yellow. All lights in the
scene are white. The project uses clustered lighting, where PlayCanvas packs a light's blue value in
a float that some graphics chips read as 0. Without blue, white light is yellow. Engine 2.25.0 and
2.26.0-beta.5 pack it the same way, so upgrading the engine does not help.

## Install

Do this in each project: "Cap Main Live Desktop", "Cap Main Live Mobile" and the dev project.

1. In the PlayCanvas editor, upload `fix-yellow-light.js` to the Assets panel.
2. Select it and set **Loading Type** to **After Engine**. It is not attached to any entity.
3. Publish a new build. If the build gets a new link, update the iframe links in
   `StudentDashBoard.jsx` (`caplivefrontend` for live, `fe` for dev).
4. Open the cap on a computer that showed yellow and add a lining photo.

Keep clustered lighting on: the scene has more than 20 lights.
