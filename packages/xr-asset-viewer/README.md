# @trysac/xr-asset-viewer

A web component to view a glTF asset in 3D, place it in your room (WebXR AR), walk around it
(WebXR VR) or open it in AR Quick Look on iOS. Only the modes the device supports get a button;
three.js loads on first use.

```html
<script type="module">
  import '@trysac/xr-asset-viewer';
</script>
<xr-asset-viewer
  src="chair.glb"
  poster="chair.avif"
  usdz="chair.usdz"
  real-size="0.5 0.9 0.5"
  vr
  alt="Wooden chair"
></xr-asset-viewer>
```

Attributes, events, theming and CSP: see docs/component.md in the source repository. MIT.
