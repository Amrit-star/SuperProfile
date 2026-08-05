(function () {
  var script = document.currentScript;
  var workspaceId = script.getAttribute("data-workspace-id");
  if (!workspaceId) {
    console.error("[helpdesk-widget] missing data-workspace-id on the script tag");
    return;
  }

  // Derive our app's origin from the script's own src so this works no
  // matter which website it's embedded on.
  var origin = new URL(script.src).origin;

  var CHAT_ICON =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';
  var CLOSE_ICON =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  var style = document.createElement("style");
  style.textContent =
    "@keyframes hd-pop{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:scale(1)}}" +
    "@keyframes hd-in{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}";
  document.head.appendChild(style);

  var bubble = document.createElement("button");
  bubble.setAttribute("aria-label", "Open chat");
  bubble.innerHTML = CHAT_ICON;
  bubble.style.cssText = [
    "position:fixed", "bottom:20px", "right:20px", "width:58px", "height:58px",
    "border-radius:9999px",
    "background:linear-gradient(135deg,#4f46e5,#7c3aed)",
    "color:#fff", "border:none",
    "box-shadow:0 8px 24px -4px rgba(79,70,229,0.5)", "cursor:pointer", "z-index:2147483000",
    "display:flex", "align-items:center", "justify-content:center",
    "animation:hd-pop .35s cubic-bezier(.16,1,.3,1) both",
    "transition:transform .15s ease",
  ].join(";");
  bubble.addEventListener("mouseenter", function () {
    bubble.style.transform = "scale(1.08)";
  });
  bubble.addEventListener("mouseleave", function () {
    bubble.style.transform = "scale(1)";
  });

  var frameWrap = document.createElement("div");
  frameWrap.style.cssText = [
    "position:fixed", "bottom:88px", "right:20px", "width:368px", "height:540px",
    "max-width:calc(100vw - 40px)", "max-height:calc(100vh - 120px)",
    "border-radius:16px", "box-shadow:0 20px 60px -12px rgba(0,0,0,0.35)",
    "z-index:2147483000", "display:none", "overflow:hidden",
    "animation:hd-in .25s cubic-bezier(.16,1,.3,1) both",
  ].join(";");

  var iframe = document.createElement("iframe");
  iframe.src = origin + "/widget?workspaceId=" + encodeURIComponent(workspaceId);
  iframe.title = "Chat widget";
  iframe.style.cssText = "width:100%;height:100%;border:none;display:block;";
  frameWrap.appendChild(iframe);

  var open = false;
  bubble.addEventListener("click", function () {
    open = !open;
    if (open) {
      frameWrap.style.display = "block";
      frameWrap.style.animation = "hd-in .25s cubic-bezier(.16,1,.3,1) both";
    } else {
      frameWrap.style.display = "none";
    }
    bubble.innerHTML = open ? CLOSE_ICON : CHAT_ICON;
  });

  document.body.appendChild(frameWrap);
  document.body.appendChild(bubble);
})();
