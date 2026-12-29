function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const {
  useState,
  useEffect
} = React;

// A browser translating the page (Google Translate, Edge) swaps the page's text for its own
// elements without React knowing. Removing or inserting next to text that is gone throws, and
// an uncaught error leaves the whole tool blank, so skip the step when the node has moved.
// Text that changes must also be one string alone in its element (`${n} shades`, not {n} shades):
// React then replaces the translated copy; text in several pieces keeps showing the old one.
const _removeChild = Node.prototype.removeChild,
  _insertBefore = Node.prototype.insertBefore;
Node.prototype.removeChild = function (child) {
  return child && child.parentNode !== this ? child : _removeChild.call(this, child);
};
Node.prototype.insertBefore = function (node, before) {
  return _insertBefore.call(this, node, before && before.parentNode !== this ? null : before);
};

// Filled heart. The trailing U+FE0E asks for the text glyph: without it phones
// draw U+2665 as a red emoji that ignores the CSS color.
const HEART = '\u2665\uFE0E';

// Look up a product's image URL from the prebuilt index.
// Keys are "brand|product|shade" lowercased.
function getProductImage(p) {
  if (!p || !window.LIPSTICK_IMAGES) return null;
  const key = `${(p.brand || '').toLowerCase()}|${(p.product || '').toLowerCase()}|${(p.shade || '').toLowerCase()}`;
  return window.LIPSTICK_IMAGES[key] || null;
}

// Most photos are retailer originals (1000-3000px) shown at 56-252px. Their
// CDNs resize on request, so ask for `px` wide; other hosts are left as they are.
function sizedImageUrl(url, px) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const host = u.hostname,
    q = u.searchParams,
    s = String(px);
  if (host === 'cdn.shopify.com' || u.pathname.includes('/cdn/shop/')) q.set('width', s);else if (host === 'm.media-amazon.com') {
    u.pathname = u.pathname.replace(/(\._[^/.]*_)?\.(jpe?g|png|webp)$/i, `._SL${px}_.$2`);
    u.search = '';
  } else if (host === 'media.ulta.com') {
    q.set('w', s);
    q.set('h', s);
    q.set('fmt', 'auto');
  } else if (host === 'images.ulta.com') {
    // Old Scene7 links redirect to media.ulta.com at 800px; go there directly
    const id = u.pathname.match(/\/is\/image\/Ulta\/([^/?]+)/)?.[1];
    return id ? `https://media.ulta.com/i/ulta/${id}?w=${px}&h=${px}&fmt=auto` : url;
  } else if (host.endsWith('sephora.com')) q.set('imwidth', s);else if (host.endsWith('.scene7.com')) {
    q.set('wid', s);
    q.set('hei', s);
  } else if (u.pathname.includes('/dw/image/v2/')) {
    q.set('sw', s);
    q.set('sh', s);
  } else return url;
  return u.toString();
}

// Product thumb: real swatch/bullet photo. The extracted color shows immediately
// as a placeholder; the photo crossfades in once loaded.
// Round heart toggle — shared by result cards, My Favorites, and shared lists
function heartBtnStyle(isLiked) {
  return {
    width: 30,
    height: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 15,
    lineHeight: 1,
    fontFamily: 'Hanken Grotesk',
    flexShrink: 0,
    background: isLiked ? 'rgba(232,180,192,0.55)' : 'rgba(255,255,255,0.82)',
    color: isLiked ? 'var(--blush-deep)' : 'var(--blush)',
    // the filled heart sits on pink
    border: '1px solid rgba(42,26,20,0.08)',
    borderRadius: '50%',
    cursor: 'pointer',
    transition: 'background 0.15s, color 0.15s, box-shadow 0.18s'
  };
}
function ProductThumb({
  product,
  size = 56,
  width,
  height,
  zoom = 1.18,
  fit = 'cover',
  radius = 10,
  ring = true,
  tint = true,
  photoPx = 400
}) {
  // Image URLs are fetched per product on screen (see supabase-data.js); re-render when this one arrives
  const [, setImagesVersion] = useState(0);
  const url = getProductImage(product);
  useEffect(() => {
    if (url || !product) return;
    const onImages = () => {
      if (getProductImage(product)) setImagesVersion(v => v + 1);
    };
    window.addEventListener('lipstick-images', onImages);
    window.requestLipstickImages?.([product]);
    return () => window.removeEventListener('lipstick-images', onImages);
  }, [product, url]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fullSize, setFullSize] = useState(false); // the resized photo failed; try the original
  const w = width ?? size,
    h = height ?? size;
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setFullSize(false);
  }, [url]);
  const showImg = url && !failed;
  const src = url && (fullSize ? url : sizedImageUrl(url, photoPx));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: w,
      height: h,
      flexShrink: 0,
      borderRadius: radius,
      overflow: 'hidden',
      background: tint ? product.hex : 'transparent',
      boxShadow: ring && (!showImg || !loaded) ? `inset 0 2px 8px ${product.hex}70` : 'none',
      border: ring ? '1px solid rgba(42,26,20,0.08)' : 'none',
      position: 'relative'
    }
  }, showImg && /*#__PURE__*/React.createElement("img", {
    key: src
    // A photo already in the cache (the color chart loads some ahead) can finish before onLoad is attached
    ,
    ref: img => {
      if (img?.complete && img.naturalWidth && !loaded) setLoaded(true);
    },
    src: src,
    alt: `${brandName(product.brand)} ${titleCase(product.shade)}`,
    loading: "lazy",
    decoding: "async",
    onLoad: () => setLoaded(true),
    onError: () => src !== url ? setFullSize(true) : setFailed(true),
    style: {
      width: '100%',
      height: '100%',
      objectFit: fit,
      transform: fit === 'cover' ? `scale(${zoom})` : 'none',
      transformOrigin: 'center',
      display: 'block',
      opacity: loaded ? 1 : 0,
      transition: 'opacity 0.2s ease'
    }
  }));
}

// Slim vertical color chip — paired with ProductThumb so the
// extracted shade reads clearly even when the photo is busy.
function ShadeChip({
  hex,
  height = 56,
  width = 10
}) {
  return /*#__PURE__*/React.createElement("div", {
    title: hex,
    style: {
      width,
      height,
      flexShrink: 0,
      borderRadius: 6,
      background: hex,
      boxShadow: `0 1px 4px ${hex}55, inset 0 1px 0 rgba(255,255,255,0.18)`,
      border: '1px solid rgba(42,26,20,0.08)'
    }
  });
}

// Visually-hidden text — screen readers only
// Brand, shade and product names and hex codes are kept as written when a visitor's browser
// translates the page (Google Translate turns "Pillow Talk" into a phrase no shop knows).
const NoTr = ({
  children
}) => /*#__PURE__*/React.createElement("span", {
  translate: "no"
}, children);
const srOnly = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap'
};

// How many shades the comparison tray holds
const MAX_COMPARE = 6;
const MATCH_CARD_TYPE = {
  brand: 11,
  meta: 12,
  body: 13,
  shade: 14
};

// Result cards name the format only for these, which aren't lipsticks in the
// usual sense; the product line is in the detail view
const CARD_FORMATS = new Set(['Lip Gloss', 'Lip Oil', 'Lip Balm & Care']);

// Single result card — image, save/compare overlay, finish · price and match tier (hideMatch: no tier)
function MatchCard({
  p,
  wishlist,
  toggleWishlist,
  pinnedItems,
  togglePin,
  onOpen,
  hideMatch
}) {
  const TYPE = MATCH_CARD_TYPE;
  const isLiked = wishlist.some(x => x.brand === p.brand && x.shade === p.shade);
  const isPinned = pinnedItems.some(x => x.brand === p.brand && x.shade === p.shade);
  const isFull = pinnedItems.length >= MAX_COMPARE && !isPinned;
  return /*#__PURE__*/React.createElement("div", {
    className: "match-card",
    style: {
      position: 'relative',
      cursor: 'pointer',
      background: '#fff',
      border: '1px solid var(--border)',
      borderRadius: 14,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      transition: 'box-shadow 0.18s, transform 0.18s'
    },
    onMouseEnter: e => {
      e.currentTarget.style.boxShadow = '0 8px 22px var(--shadow)';
      e.currentTarget.style.transform = 'translateY(-2px)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.boxShadow = 'none';
      e.currentTarget.style.transform = 'none';
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onOpen,
    "aria-label": `See details for ${p.brand} ${p.shade}`,
    style: {
      position: 'absolute',
      inset: 0,
      zIndex: 1,
      background: 'none',
      border: 0,
      padding: 0,
      borderRadius: 14,
      cursor: 'pointer'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 106,
      background: 'var(--cream-dark)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    role: "img",
    "aria-label": `Swatch ${p.hex}`,
    title: p.hex,
    style: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 18,
      background: p.hex
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      paddingLeft: 18
    }
  }, /*#__PURE__*/React.createElement(ProductThumb, {
    product: p,
    width: "100%",
    height: "100%",
    fit: "contain",
    radius: 0,
    ring: false,
    tint: false
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      right: 5,
      top: 5,
      bottom: 5,
      zIndex: 2,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      toggleWishlist(p);
    },
    "aria-pressed": isLiked,
    "aria-label": `${isLiked ? 'Remove' : 'Save'} ${p.brand} ${p.shade} ${isLiked ? 'from' : 'to'} My Favorites`,
    title: isLiked ? 'Remove from My Favorites' : 'Save to My Favorites',
    className: "match-card-action",
    style: heartBtnStyle(isLiked)
  }, isLiked ? HEART : '♡'), /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      togglePin(p);
    },
    "aria-label": `${isPinned ? 'Remove' : 'Add'} ${p.brand} ${p.shade} ${isPinned ? 'from' : 'to'} comparison`,
    title: isPinned ? 'Remove from comparison' : isFull ? `Max ${MAX_COMPARE} items` : 'Add to comparison',
    disabled: isFull,
    className: "match-card-action",
    style: {
      width: 30,
      height: 30,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 15,
      lineHeight: 1,
      fontFamily: 'Hanken Grotesk',
      background: isPinned ? 'var(--espresso)' : 'rgba(255,255,255,0.82)',
      color: isPinned ? '#FAF6F1' : 'var(--blush)',
      border: '1px solid rgba(42,26,20,0.08)',
      borderRadius: '50%',
      cursor: isFull ? 'not-allowed' : 'pointer',
      opacity: isFull ? 0.4 : 1
    }
  }, isPinned ? '✕' : '+'))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 9px 9px',
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.brand,
      color: 'var(--espresso)',
      fontFamily: 'Hanken Grotesk',
      fontWeight: 700,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Brand: "), /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.shade,
      fontFamily: 'Hanken Grotesk',
      color: 'var(--espresso-mid)',
      lineHeight: 1.3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Shade: "), /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), CARD_FORMATS.has(p.format) && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.meta,
      fontFamily: 'Hanken Grotesk',
      color: 'var(--espresso-mid)',
      lineHeight: 1.35
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Type: "), formatMenuLabel(p.format)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      marginTop: 'auto',
      paddingTop: 4,
      fontSize: TYPE.meta,
      lineHeight: 1.35
    }
  }, !hideMatch && /*#__PURE__*/React.createElement("span", {
    title: `Color distance ΔE ${p.distance.toFixed(1)}, lower is closer`,
    style: {
      fontWeight: 600,
      color: 'var(--blush-deep)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Match: "), /*#__PURE__*/React.createElement("span", null, matchTier(p.distance))), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--espresso-mid)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, [(p.finish || '').trim(), p.price_tier || '$$'].filter(Boolean).join(' · ')))));
}

// What a result was matched against, for the detail view's side-by-side strip.
// Wheel colors are left out: the strip is for holding a lipstick against the
// one color or lipstick the visitor brought.
const DETAIL_SOURCES = {
  __photo__: 'photo',
  __hex__: 'hex',
  __list__: 'list',
  __dupe__: 'dupe'
};
function detailSourceLabel(source) {
  if (source.id === '__photo__') return source.label || 'Your photo';
  if (source.id === '__hex__') return 'Your color';
  const key = source.sourceKey || '';
  return titleCase(key.slice(key.indexOf('|') + 1)) || 'Your shade';
}
const MATCH_DETAIL_TYPE = {
  eyebrow: 11,
  brand: 12,
  body: 13,
  value: 15,
  match: 17,
  shade: 23
};

// A result card opened up: bottom sheet on phones, centered dialog on desktop
// (.match-detail in index.html). `source` is the color it was matched against,
// or null when the swatch shows the lipstick alone.
function MatchDetail({
  p,
  source,
  onClose,
  wishlist,
  toggleWishlist,
  pinnedItems,
  togglePin,
  hideMatch
}) {
  const TYPE = MATCH_DETAIL_TYPE;
  const isLiked = wishlist.some(x => x.brand === p.brand && x.shade === p.shade);
  const isPinned = pinnedItems.some(x => x.brand === p.brand && x.shade === p.shade);
  const isFull = pinnedItems.length >= MAX_COMPARE && !isPinned;
  const ink = bandInk(p.hex);
  const redName = shadeLabel(p.hex);
  const dialogRef = useDialog(onClose);
  useBackToClose(onClose);
  const facts = [['Finish', (p.finish || '').trim() || 'Unlisted'], ['Type', p.format], ['Price', p.price_tier || '$$'], p.discontinued && ['Status', 'Discontinued']].filter(f => f && f[1]);
  const stripHalf = {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    alignItems: 'flex-end',
    padding: '8px 10px',
    fontSize: TYPE.body,
    fontWeight: 600
  };
  const actionBtn = {
    height: 48,
    borderRadius: 24,
    fontFamily: 'Hanken Grotesk',
    fontSize: TYPE.value,
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  };
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    className: "match-detail-backdrop",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    className: "match-detail",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": `${p.brand} ${p.shade} details`,
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: 44,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "match-detail-handle",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    "aria-label": "Close details",
    style: {
      position: 'absolute',
      right: 6,
      top: 0,
      width: 44,
      height: 44,
      border: 0,
      padding: 0,
      cursor: 'pointer',
      background: 'none',
      color: 'var(--espresso-mid)',
      fontSize: 20,
      lineHeight: 1,
      fontFamily: 'Hanken Grotesk'
    }
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '2px 18px 22px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      fontFamily: 'Hanken Grotesk'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14,
      alignItems: 'stretch'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "match-detail-photo",
    style: {
      position: 'relative',
      flexShrink: 0,
      borderRadius: 12,
      background: 'var(--cream-dark)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 8
    }
  }, /*#__PURE__*/React.createElement(ProductThumb, {
    product: p,
    width: "100%",
    height: "100%",
    fit: "contain",
    radius: 0,
    ring: false,
    tint: false
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 6,
      overflowWrap: 'anywhere'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.body,
      fontWeight: 700,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Brand: "), /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: TYPE.shade,
      lineHeight: 1.08,
      color: 'var(--espresso)',
      fontVariantNumeric: 'lining-nums'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Shade: "), /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.value,
      lineHeight: 1.35,
      color: 'var(--text-body)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Product: "), /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product))), redName && /*#__PURE__*/React.createElement("div", {
    style: {
      ...RED_LABEL_STYLE,
      fontSize: TYPE.eyebrow
    }
  }, redName))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 3,
      height: 64,
      borderRadius: 12,
      overflow: 'hidden',
      background: '#fff'
    }
  }, source && /*#__PURE__*/React.createElement("div", {
    style: {
      ...stripHalf,
      background: source.hex,
      color: bandInk(source.hex)
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, detailSourceLabel(source))), /*#__PURE__*/React.createElement("div", {
    role: source ? undefined : 'img',
    "aria-label": source ? undefined : `Swatch ${p.hex}`,
    style: {
      ...stripHalf,
      justifyContent: 'flex-end',
      background: p.hex,
      color: ink
    }
  }, source && 'This lipstick')), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: 12
    }
  }, !hideMatch && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.match,
      fontWeight: 600,
      color: 'var(--blush-deep)'
    }
  }, matchTier(p.distance)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, p.hex.toUpperCase()), !hideMatch && ` · ΔE ${p.distance.toFixed(1)}`))), /*#__PURE__*/React.createElement("dl", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))',
      gap: 8,
      margin: 0
    }
  }, facts.map(([label, value]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      background: 'var(--cream)',
      borderRadius: 10,
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("dt", {
    style: {
      fontSize: TYPE.eyebrow,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: 'var(--espresso-mid)'
    }
  }, label), /*#__PURE__*/React.createElement("dd", {
    style: {
      margin: 0,
      fontSize: TYPE.value,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, value)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleWishlist(p),
    "aria-pressed": isLiked,
    "aria-label": `${isLiked ? 'Remove' : 'Save'} ${p.brand} ${p.shade} ${isLiked ? 'from' : 'to'} My Favorites`,
    style: {
      ...actionBtn,
      cursor: 'pointer',
      background: isLiked ? 'var(--blush-deep)' : 'var(--espresso)',
      color: '#FAF6F1',
      border: `1px solid ${isLiked ? 'var(--blush-deep)' : 'var(--espresso)'}`
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, isLiked ? HEART : '♡'), isLiked ? /*#__PURE__*/React.createElement("span", {
    key: "saved"
  }, "Saved") : /*#__PURE__*/React.createElement("span", {
    key: "save"
  }, "Save", /*#__PURE__*/React.createElement("span", {
    className: "match-detail-long"
  }, " to My Favorites"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => togglePin(p),
    disabled: isFull,
    "aria-pressed": isPinned,
    "aria-label": `${isPinned ? 'Remove' : 'Add'} ${p.brand} ${p.shade} ${isPinned ? 'from' : 'to'} comparison`,
    title: isFull ? `Max ${MAX_COMPARE} items` : undefined,
    style: {
      ...actionBtn,
      cursor: isFull ? 'not-allowed' : 'pointer',
      opacity: isFull ? 0.4 : 1,
      background: isPinned ? 'var(--cream-dark)' : '#fff',
      color: 'var(--espresso)',
      border: '1px solid var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, isPinned ? '✓' : '+'), /*#__PURE__*/React.createElement("span", null, isPinned ? 'Comparing' : 'Compare')))))), document.body);
}

// Utility: luminance for text contrast
function luminance(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Compact tonal ramp anchored to a specific shade (perSide lighter, anchor, perSide deeper).
// Used in the results-panel strip for all entry points.
function generateToneSteps(anchorHex, perSide = 2, stepL = 13, baseName = 'This shade') {
  const [L0, a0, b0] = hexToLab(anchorHex);
  const C0 = Math.sqrt(a0 * a0 + b0 * b0);
  const hueRad = Math.atan2(b0, a0);
  const out = [];
  for (let d = -perSide; d <= perSide; d++) {
    const L = Math.max(14, Math.min(90, L0 - d * stepL));
    const C = C0 * (1 - 0.12 * Math.abs(d));
    const name = d === 0 ? baseName : d < 0 ? d === -perSide ? `${baseName} · lightest` : `${baseName} · lighter` : d === perSide ? `${baseName} · deepest` : `${baseName} · deeper`;
    out.push({
      id: `t-${d}`,
      hex: labToHex(L, Math.cos(hueRad) * C, Math.sin(hueRad) * C),
      name
    });
  }
  return {
    ramp: out,
    anchorStep: out[perSide],
    anchorIdx: perSide
  };
}

// A ramp step counts as "no options" if even the closest real product is this
// far away in CIEDE2000 — calibrated against the catalog so it only trips for the
// hand-curated novelty wheel colors that are already known outliers, not for
// ordinary shades. (Well beyond "just noticeable"; equivalent to the old ΔE76
// cutoff of 10, which reads as a clearly different color, not a slightly-off match.)
const NO_MATCH_DELTA_E = 6.5;

// How close a result is, in words, by CIEDE2000 distance (1 is about the smallest
// difference the eye can see). Replaces a "100 − ΔE" percentage, which read 90–100%
// for nearly every result and promised more than a color measured from photos can.
const MATCH_TIERS = [[1, 'Very close color'], [2, 'Close color'], [3.5, 'Similar color'], [Infinity, 'Same color family']];
function matchTier(distance) {
  return MATCH_TIERS.find(([max]) => distance <= max)[1];
}

// How far from the color a result may be. Normally maxDeltaE past the closest match. The color
// chart instead uses a fixed distance from the pick, so two picks the eye can't tell apart search
// the same area and get the same lipsticks; only where the catalogue is thin (nothing that close)
// does it reach a little past the closest match. Blues and greens are so rare (a few dozen in the
// catalogue) that a blue or green pick searches a much wider area, so navy also finds blue-black.
const CHART_RADIUS = 2.5,
  CHART_SPARSE = 1,
  CHART_RARE_RADIUS = 9,
  CHART_RARE = ['blue', 'green'];
// Where fewer lipsticks on sale than this are that close (cool mauves, purples), the chart shows the
// closest until this many are in, as the color wheel does; the card just says "N results" either way,
// so the wording doesn't switch as the dot moves (the write-up explains the minimum)
const CHART_MIN = 20;
// A link with range=wide (e.g. one shared on Pinterest) searches a wider area, for every pick
// made on that visit; the chart's own links keep it.
const CHART_WIDE_RADIUS = 3.5;
const CHART_WIDE = new URLSearchParams(window.location.search).get('range') === 'wide';
// chartLab is the chart's pick (null elsewhere)
function bandCut(best, maxDeltaE, chartLab) {
  if (!chartLab) return best + maxDeltaE;
  const radius = CHART_RARE.includes(colorFamily(...chartLab)) ? CHART_RARE_RADIUS : CHART_WIDE ? CHART_WIDE_RADIUS : CHART_RADIUS;
  return Math.max(radius, best + CHART_SPARSE);
}
// What the results show: everything within the cut-off, and never fewer than five
function withinCut(candidates, cut) {
  const inBand = candidates.filter(p => p.distance <= cut);
  return inBand.length >= 5 ? inBand : candidates.slice(0, 5);
}
function matchBand(candidates, maxDeltaE, chartLab) {
  const cut = bandCut(candidates[0]?.distance ?? 0, maxDeltaE, chartLab);
  return chartLab ? wheelMatches(candidates, cut, CHART_MIN) : withinCut(candidates, cut);
}
// The color wheel browses a color, so it shows a fixed distance around it, not a margin past the closest lipstick
const WHEEL_RADIUS = 3.5;
// A wheel color with few lipsticks that close (purples are rare and spread out) shows the closest
// until at least this many on sale are in, so the results never come down to a handful
const WHEEL_MIN = 20;
// (the color chart uses the same rule with its own radius and minimum, matchBand)
function wheelMatches(candidates, radius = WHEEL_RADIUS, min = WHEEL_MIN) {
  const inBand = candidates.filter(p => p.distance <= radius);
  if (inBand.filter(p => !p.discontinued).length >= min) return inBand;
  const out = [];
  let onSale = 0;
  for (const p of candidates) {
    if (onSale >= min && p.distance > radius) break;
    out.push(p);
    if (!p.discontinued) onSale++;
  }
  return out;
}
// Photo samples together also show lipsticks that sit between two of them: up to REACH past a sample's own
// cut-off, toward the other sample and within PATH of a color on the straight line between the two. Samples
// closer than about 4 have nothing to add, since their matches already meet. Past MAX apart it's skipped:
// one of them is likely shadow or shine, so what lies between isn't the lipstick's color.
const BETWEEN = {
  REACH: 1.25,
  PATH: 1.25,
  MAX: 10,
  STEPS: 12
};
// picks: each sample's { lab, wide }, wide being its closest lipsticks out to the extra reach
function betweenMatches(picks) {
  const found = new Set();
  picks.forEach((a, i) => picks.forEach((b, j) => {
    const apart = i === j ? 0 : deltaE(a.lab, b.lab);
    if (!apart || apart > BETWEEN.MAX) return;
    const path = Array.from({
      length: BETWEEN.STEPS + 1
    }, (_, k) => a.lab.map((v, c) => v + (b.lab[c] - v) * k / BETWEEN.STEPS));
    a.wide.forEach(p => {
      if (deltaE(b.lab, p.lab) < apart && path.some(q => deltaE(q, p.lab) <= BETWEEN.PATH)) found.add(p);
    });
  }));
  return [...found];
}
// A photo sample is matched to every shade inside its circle (patchShades), not just its one middle color: anything
// within PHOTO_RADIUS of the middle color (the first shade) or PHOTO_SHADE_RADIUS of another, so a bigger circle finds
// more. Where the catalogue is thin it reaches a little past the closest lipstick, and shows at least CHART_MIN on
// sale, as the chart does.
// distance is to the nearest of the shades, and from is that shade's hex. Ordered by how close they are in words
// (matchTier); within each, the shades take turns, so the first results aren't all from the same one.
const PHOTO_RADIUS = 2.5,
  PHOTO_SHADE_RADIUS = 1.5;
function photoMatches(shades) {
  const labs = shades.map(hexToLab);
  const near = maxL => {
    const out = [];
    for (const p of REAL_PRODUCTS) {
      let distance = Infinity,
        k = -1;
      labs.forEach((lab, i) => {
        if (Math.abs(lab[0] - p.lab[0]) > maxL) return;
        const d = deltaE(lab, p.lab);
        if (d < distance && (!i || d <= PHOTO_SHADE_RADIUS)) {
          distance = d;
          k = i;
        }
      });
      if (k >= 0) out.push({
        ...p,
        distance,
        from: shades[k]
      });
    }
    return out.sort((a, b) => a.distance - b.distance);
  };
  // A lipstick more than 5 lighter or darker is always past PHOTO_RADIUS: measured only when there are too few without it
  let close = near(5);
  if (close.filter(p => p.distance <= PHOTO_RADIUS && !p.discontinued).length < CHART_MIN) close = near(Infinity);
  const cut = Math.max(PHOTO_RADIUS, (close[0]?.distance ?? 0) + CHART_SPARSE);
  const turns = new Map(),
    order = new Map();
  const list = wheelMatches(close, cut, CHART_MIN);
  list.forEach(p => {
    const tier = MATCH_TIERS.findIndex(([max]) => p.distance <= max),
      key = tier + p.from,
      turn = turns.get(key) || 0;
    turns.set(key, turn + 1);
    order.set(p, [tier, turn]);
  });
  return list.sort((a, b) => order.get(a)[0] - order.get(b)[0] || order.get(a)[1] - order.get(b)[1] || a.distance - b.distance);
}
// The dupe finder's margin past the closest lipstick
const DUPE_DELTA_E = 4;
// Every black lipstick, closest first: what a black pick on the chart or the wheel (Onyx) shows
function blackMatches(lab) {
  return REAL_PRODUCTS.filter(p => isBlackLab(p.lab)).map(p => ({
    ...p,
    distance: deltaE(lab, p.lab)
  })).sort((a, b) => a.distance - b.distance);
}
// The color chart's results for a pick
function chartMatches(hex, maxDeltaE) {
  const lab = hexToLab(hex);
  return isBlackLab(lab) ? blackMatches(lab) : matchBand(getClosestColors(hex, 500), maxDeltaE, lab);
}
function nearestProductDistance(hex) {
  const lab = hexToLab(hex);
  let best = Infinity;
  for (const p of REAL_PRODUCTS) {
    const d = deltaE(lab, p.lab);
    if (d < best) best = d;
  }
  return best;
}

// ── Color math helpers ─────────────────────────────────────────────────────────
function hexToRgb(hex) {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16)
  };
}
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;
  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
    }
  }
  return {
    h: h * 360,
    s,
    l
  };
}
function getHsl(hex) {
  const {
    r,
    g,
    b
  } = hexToRgb(hex);
  return rgbToHsl(r, g, b);
}

// ── Segmented Color Wheel ──────────────────────────────────────────────────────
// Each of the 40 colors gets its own arc segment — clear boundaries, labeled,
// clickable. Colors ordered by family, then hue (wheelFamilyOrder); arranged in 2 rings
// (lighter of each pair outer).
const WHEEL_TYPE = {
  micro: 11,
  name: 14
};
// The order of the wheel's colors, clockwise from the novelty block at the bottom: reds
// (orange-red to blue-red), pinks and berries (cool to warm), then nudes, corals and browns
// (WHEEL_FAMILIES; "Nude and brown" splits into its lighter half, nudes, and deeper half,
// browns). Each group is sorted by hue; there's no gap between groups.
function wheelFamilyOrder(list) {
  const hue = c => {
    const h = getHsl(c.hex).h;
    return h > 300 ? h - 360 : h;
  }; // pinks just below 0°, next to the reds
  const byHue = (arr, dir = 1) => [...arr].sort((a, b) => dir * (hue(a) - hue(b)));
  const fam = name => {
    const names = new Set((WHEEL_FAMILIES.find(f => f[0] === name) || [, []])[1]);
    return list.filter(c => names.has(c.name));
  };
  const nudeBrown = fam('Nude and brown').sort((a, b) => hexToLab(b.hex)[0] - hexToLab(a.hex)[0]);
  const half = Math.ceil(nudeBrown.length / 2);
  const order = [...byHue(fam('Red'), -1), ...byHue([...fam('Pink'), ...fam('Berry and wine')]), ...byHue(nudeBrown.slice(0, half)), ...byHue(fam('Coral and peach')), ...byHue(nudeBrown.slice(half))];
  const placed = new Set(order);
  return [...order, ...list.filter(c => !placed.has(c))]; // a color missing from WHEEL_FAMILIES still shows
}
function ColorWheel({
  colors,
  selectedId,
  onSelect,
  hoveredId,
  onHover
}) {
  const SIZE = 440;
  const CX = SIZE / 2,
    CY = SIZE / 2;
  const N = colors.length;
  const SINGLE_RING = N <= 14 || N % 2 !== 0;
  const HALF = SINGLE_RING ? N : N / 2;

  // Radii scale with SIZE (designed for 380; scale up/down proportionally)
  const S = SIZE / 380;
  // Outer ring radii
  const R_OUTER_OUT = 184 * S;
  const R_OUTER_IN = 110 * S;
  // Inner ring radii (only used in 2-ring mode)
  const R_INNER_OUT = 108 * S;
  const R_INNER_IN = 44 * S;
  // Single-ring radii (one wide ring covering both)
  const R_SINGLE_OUT = 184 * S;
  const R_SINGLE_IN = 60 * S;
  const GAP_DEG = 0.8;
  const DIVIDER_GAP = 0; // no visual gap — novelty block sits at bottom, GMM fills the rest

  // Build segments with explicit angle ranges.
  // GMM colors hue-sorted across most of the wheel; novelty colors hue-sorted
  // in a fixed block at the bottom (180°), separated by DIVIDER_GAP.
  const segments = [];
  {
    const sortByHue = arr => [...arr].sort((a, b) => getHsl(a.hex).h - getHsl(b.hex).h);
    const gmmColors = wheelFamilyOrder(colors.filter(c => !c.novelty));
    const novColors = sortByHue(colors.filter(c => c.novelty));
    const sliceDeg = (360 - DIVIDER_GAP) / HALF;
    const novHalf = SINGLE_RING ? novColors.length : novColors.length / 2;
    const gmmHalf = SINGLE_RING ? gmmColors.length : gmmColors.length / 2;
    const novSpan = novHalf * sliceDeg;
    const novStart = 180 - novSpan / 2; // center novelty block at bottom (180°)
    const gmmStart = novStart + novSpan + DIVIDER_GAP;
    for (let i = 0; i < gmmHalf; i++) {
      const a = gmmColors[i * 2],
        b = gmmColors[i * 2 + 1];
      const la = getHsl(a.hex).l,
        lb = getHsl(b.hex).l;
      const outer = la >= lb ? a : b,
        inner = la >= lb ? b : a;
      const s = gmmStart + i * sliceDeg;
      segments.push({
        outer,
        inner,
        startDeg: s + GAP_DEG / 2,
        endDeg: s + sliceDeg - GAP_DEG / 2
      });
    }
    for (let i = 0; i < novHalf; i++) {
      const a = novColors[i * 2],
        b = novColors[i * 2 + 1];
      const la = getHsl(a.hex).l,
        lb = getHsl(b.hex).l;
      const outer = la >= lb ? a : b,
        inner = la >= lb ? b : a;
      const s = novStart + i * sliceDeg;
      segments.push({
        outer,
        inner,
        startDeg: s + GAP_DEG / 2,
        endDeg: s + sliceDeg - GAP_DEG / 2
      });
    }
  }

  // Keyboard: the wheel is one Tab stop. Arrow keys move the focus (left/right around the ring,
  // up/down between the outer and inner ring), Enter or Space picks the color.
  // With a mouse, the center names the color under the pointer. Touch screens have no hover
  // (a tap picks the color), so there the center keeps showing the picked color.
  const [canHover] = useState(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  const hovered = canHover ? colors.find(c => c.id === hoveredId) : null;
  const [rovingId, setRovingId] = useState(null); // the segment Tab lands on
  const [ringId, setRingId] = useState(null); // the segment showing a keyboard focus ring
  const cellEls = React.useRef({});
  const around = [...segments].sort((p, q) => (p.startDeg % 360 + 360) % 360 - (q.startDeg % 360 + 360) % 360);
  const hasCell = id => segments.some(sg => sg.outer.id === id || sg.inner?.id === id);
  const tabId = hasCell(rovingId) ? rovingId : hasCell(selectedId) ? selectedId : around[0]?.outer.id;
  function onCellKey(e, c) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return onSelect(c);
    }
    const i = around.findIndex(sg => sg.outer.id === c.id || sg.inner?.id === c.id);
    if (i < 0) return;
    const onInner = around[i].inner?.id === c.id;
    const step = {
      ArrowRight: 1,
      ArrowLeft: -1
    }[e.key];
    let next = null;
    if (step) {
      const sg = around[(i + step + around.length) % around.length];
      next = onInner && sg.inner ? sg.inner : sg.outer;
    } else if (e.key === 'ArrowDown') next = around[i].inner || null;else if (e.key === 'ArrowUp') next = around[i].outer;
    if (!next || next.id === c.id) {
      if (next) e.preventDefault();
      return;
    }
    e.preventDefault();
    setRovingId(next.id);
    cellEls.current[next.id]?.focus();
  }
  const cellProps = c => ({
    ref: el => {
      cellEls.current[c.id] = el;
    },
    role: 'button',
    tabIndex: c.id === tabId ? 0 : -1,
    'aria-label': c.name,
    'aria-pressed': c.id === selectedId,
    onKeyDown: e => onCellKey(e, c),
    onFocus: e => {
      setRovingId(c.id);
      onHover(c.id);
      if (e.target.matches(':focus-visible')) setRingId(c.id);
    },
    onBlur: () => {
      setRingId(null);
      onHover(null);
    }
  });
  function polarToXY(angleDeg, r) {
    const rad = (angleDeg - 90) * Math.PI / 180;
    return {
      x: CX + r * Math.cos(rad),
      y: CY + r * Math.sin(rad)
    };
  }
  function arcPath(startDeg, endDeg, rOuter, rInner) {
    const s1 = polarToXY(startDeg, rOuter);
    const e1 = polarToXY(endDeg, rOuter);
    const s2 = polarToXY(endDeg, rInner);
    const e2 = polarToXY(startDeg, rInner);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return [`M ${s1.x} ${s1.y}`, `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${e1.x} ${e1.y}`, `L ${s2.x} ${s2.y}`, `A ${rInner} ${rInner} 0 ${largeArc} 0 ${e2.x} ${e2.y}`, 'Z'].join(' ');
  }

  // Label position: midpoint of arc, mid-radius
  function labelPos(startDeg, endDeg, rOuter, rInner) {
    const midDeg = (startDeg + endDeg) / 2;
    const midR = (rOuter + rInner) / 2;
    return polarToXY(midDeg, midR);
  }

  // Text rotation: radial, pointing outward
  function labelRotation(startDeg, endDeg) {
    const mid = (startDeg + endDeg) / 2;
    // Keep text readable: flip if in bottom half
    return mid > 90 && mid < 270 ? mid + 90 : mid - 90;
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: `0 0 ${SIZE} ${SIZE}`,
    width: "100%",
    role: "group",
    "aria-label": "Lipstick color wheel. Arrow keys move between colors; Enter picks one.",
    style: {
      filter: 'drop-shadow(0 6px 24px rgba(42,26,20,0.14))',
      maxWidth: SIZE,
      height: 'auto',
      display: 'block'
    }
  }, /*#__PURE__*/React.createElement("circle", {
    cx: CX,
    cy: CY,
    r: R_OUTER_OUT + 2,
    fill: "#F0E8DF"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: CX,
    cy: CY,
    r: R_OUTER_OUT + 2,
    fill: "none",
    stroke: "#E0D0C0",
    strokeWidth: "1.5"
  }), segments.map(({
    outer,
    inner,
    startDeg,
    endDeg
  }) => {
    const outerSelected = outer.id === selectedId;
    const innerSelected = inner && inner.id === selectedId;
    const outerHovered = outer.id === hoveredId;
    const innerHovered = inner && inner.id === hoveredId;

    // Pick radii based on single vs double ring
    const outerR1 = SINGLE_RING ? R_SINGLE_OUT : R_OUTER_OUT;
    const outerR2 = SINGLE_RING ? R_SINGLE_IN : R_OUTER_IN + 1;
    const outerPath = arcPath(startDeg, endDeg, outerR1, outerR2);
    const innerPath = inner ? arcPath(startDeg, endDeg, R_INNER_OUT - 1, R_INNER_IN) : null;
    const outerLabel = labelPos(startDeg, endDeg, outerR1, outerR2);
    const innerLabel = inner ? labelPos(startDeg, endDeg, R_INNER_OUT - 1, R_INNER_IN) : null;
    const outerRot = labelRotation(startDeg, endDeg);
    const innerRot = inner ? labelRotation(startDeg, endDeg) : 0;
    const outerLum = luminance(outer.hex);
    const innerLum = inner ? luminance(inner.hex) : 0;
    return /*#__PURE__*/React.createElement("g", {
      key: outer.id
    }, /*#__PURE__*/React.createElement("path", _extends({
      d: outerPath,
      fill: outer.hex,
      stroke: outerSelected ? '#2A1A14' : '#FAF6F1',
      strokeWidth: outerSelected ? 2 : 1,
      opacity: outerHovered && !outerSelected ? 0.82 : 1
    }, cellProps(outer), {
      style: {
        cursor: 'pointer',
        transition: 'opacity 0.12s',
        outline: 'none'
      },
      onClick: () => onSelect(outer),
      onMouseEnter: () => onHover(outer.id),
      onMouseLeave: () => onHover(null)
    })), outerSelected && /*#__PURE__*/React.createElement("path", {
      d: outerPath,
      fill: "none",
      stroke: "#2A1A14",
      strokeWidth: "2.5",
      opacity: "0.6"
    }), inner && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", _extends({
      d: innerPath,
      fill: inner.hex,
      stroke: innerSelected ? '#2A1A14' : '#FAF6F1',
      strokeWidth: innerSelected ? 2 : 1,
      opacity: innerHovered && !innerSelected ? 0.82 : 1
    }, cellProps(inner), {
      style: {
        cursor: 'pointer',
        transition: 'opacity 0.12s',
        outline: 'none'
      },
      onClick: () => onSelect(inner),
      onMouseEnter: () => onHover(inner.id),
      onMouseLeave: () => onHover(null)
    })), innerSelected && /*#__PURE__*/React.createElement("path", {
      d: innerPath,
      fill: "none",
      stroke: "#2A1A14",
      strokeWidth: "2.5",
      opacity: "0.6"
    })));
  }), ringId && (() => {
    const sg = segments.find(x => x.outer.id === ringId || x.inner?.id === ringId);
    if (!sg) return null;
    const d = sg.inner?.id === ringId ? arcPath(sg.startDeg, sg.endDeg, R_INNER_OUT - 1, R_INNER_IN) : arcPath(sg.startDeg, sg.endDeg, SINGLE_RING ? R_SINGLE_OUT : R_OUTER_OUT, SINGLE_RING ? R_SINGLE_IN : R_OUTER_IN + 1);
    return /*#__PURE__*/React.createElement("g", {
      style: {
        pointerEvents: 'none'
      }
    }, /*#__PURE__*/React.createElement("path", {
      d: d,
      fill: "none",
      stroke: "#fff",
      strokeWidth: "7",
      strokeLinejoin: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: d,
      fill: "none",
      stroke: "#2A1A14",
      strokeWidth: "3",
      strokeLinejoin: "round"
    }));
  })(), (() => {
    const r = (SINGLE_RING ? R_SINGLE_IN : R_INNER_IN) - 1;
    const picked = colors.find(c => c.id === selectedId);
    const shown = hovered || picked;
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: CX,
      cy: CY,
      r: r,
      fill: shown ? shown.hex : '#FAF6F1',
      stroke: "#E0D0C0",
      strokeWidth: "1.5",
      style: {
        transition: hovered ? 'none' : 'fill 0.3s ease'
      }
    }), shown && /*#__PURE__*/React.createElement("foreignObject", {
      x: CX - r,
      y: CY - r,
      width: r * 2,
      height: r * 2,
      style: {
        pointerEvents: 'none'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        height: '100%',
        padding: '0 8px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        textAlign: 'center',
        color: bandInk(shown.hex),
        userSelect: 'none'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'Gloock',
        fontSize: WHEEL_TYPE.name,
        fontWeight: 400,
        lineHeight: 1.05
      }
    }, shown.name), /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: WHEEL_TYPE.micro,
        fontWeight: 500,
        lineHeight: 1.2
      }
    }, shown.tag || chartColorName(shown.hex)))));
  })(), /*#__PURE__*/React.createElement("circle", {
    cx: CX,
    cy: CY,
    r: R_OUTER_OUT + 2,
    fill: "none",
    stroke: "#D8C8B8",
    strokeWidth: "1"
  })));
}

// ── Filter Dropdown ───────────────────────────────────────────────────────────
// A filter menu's "Clear ✕"
function FilterClear({
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    onMouseEnter: e => {
      e.currentTarget.style.textDecoration = 'underline';
    },
    onMouseLeave: e => {
      e.currentTarget.style.textDecoration = 'none';
    },
    style: {
      fontSize: 12,
      padding: 0,
      border: 'none',
      background: 'transparent',
      flex: 'none',
      color: 'var(--blush-deep)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontWeight: 500,
      letterSpacing: '0.04em',
      textUnderlineOffset: 3
    }
  }, "Clear \u2715");
}
// `header` sits above the chips (the Brand menu's search box). With clearOnTop the header
// has its own Clear, so a long list doesn't have to be scrolled to reach one at the bottom.
function FilterDropdown({
  label,
  count,
  onClear,
  isOpen,
  onOpen,
  header,
  clearOnTop,
  children
}) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!isOpen) return;
    function handle(e) {
      if (ref.current && !ref.current.contains(e.target)) onOpen(null);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [isOpen, onOpen]);
  // Shift the menu left when it would run past the right edge of the screen (a button at the end of a row on a phone)
  const panel = React.useRef(null);
  const [shift, setShift] = React.useState(0);
  React.useLayoutEffect(() => {
    if (!isOpen || !panel.current) {
      setShift(0);
      return;
    }
    const r = panel.current.getBoundingClientRect();
    const over = r.right - shift - (document.documentElement.clientWidth - 8);
    setShift(over > 0 ? Math.min(over, r.left - shift - 8) : 0);
  }, [isOpen]);
  return /*#__PURE__*/React.createElement("div", {
    ref: ref,
    style: {
      position: 'relative'
    },
    onKeyDown: e => {
      if (e.key === 'Escape' && isOpen) {
        e.stopPropagation();
        onOpen(null);
        ref.current.querySelector('button').focus();
      }
    }
  }, /*#__PURE__*/React.createElement("button", {
    "aria-expanded": isOpen,
    onClick: () => onOpen(isOpen ? null : label),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      fontSize: 11,
      padding: '5px 12px',
      borderRadius: 20,
      border: `1.5px solid ${count ? 'var(--espresso-mid)' : 'var(--border)'}`,
      background: count ? 'rgba(92,61,48,0.08)' : isOpen ? 'var(--cream-dark)' : 'transparent',
      color: count ? 'var(--espresso-mid)' : 'var(--text-muted)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontWeight: count ? 500 : 400,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s'
    }
  }, label, count > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: 'var(--espresso-mid)',
      color: '#fff',
      fontSize: 11,
      padding: '1px 6px',
      borderRadius: 20,
      lineHeight: 1.6
    }
  }, count), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      opacity: 0.55,
      transform: isOpen ? 'rotate(180deg)' : 'none',
      transition: 'transform 0.15s'
    }
  }, "\u25BC")), isOpen && /*#__PURE__*/React.createElement("div", {
    ref: panel,
    style: {
      position: 'absolute',
      top: 'calc(100% + 7px)',
      left: -shift,
      zIndex: 60,
      background: '#fff',
      border: '1px solid var(--border)',
      borderRadius: 14,
      boxShadow: '0 10px 30px rgba(42,26,20,0.18)',
      padding: 14,
      minWidth: 200,
      maxWidth: 300,
      animation: 'fadeUp 0.15s ease'
    }
  }, header, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, children), count > 0 && !clearOnTop && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 12,
      paddingTop: 10,
      borderTop: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.04em'
    }
  }, `${count} selected`), /*#__PURE__*/React.createElement(FilterClear, {
    onClick: onClear
  }))));
}

// The Brand filter gets a search box once it lists more brands than this
const BRAND_SEARCH_MIN = 10;
// Brands in `brands` that `query` finds, the same way the dupe finder's brand box does:
// ignoring case, spaces and punctuation ("elf"), other names ("ysl"), and typos when nothing matches as typed
function searchBrands(query, brands) {
  const q = normSearch(query);
  if (!q) return brands;
  const starts = [],
    incl = [];
  for (const b of brands) {
    const key = normSearch(b),
      aliases = brandAliases(b);
    if (key.startsWith(q) || aliases.some(a => a.startsWith(q)) || wordTails(b).some(t => t.startsWith(q))) starts.push(b);else if (key.includes(q)) incl.push(b);
  }
  if (starts.length || incl.length) return [...starts, ...incl];
  const max = typoLimit(q);
  if (max < 0) return [];
  return brands.map(b => ({
    b,
    d: typoScore(q, [...wordTails(b), ...brandAliases(b)], max)
  })).filter(x => x.d <= max).sort((x, y) => x.d - y.d).map(x => x.b);
}

// ── Filters in the color chart's results sheet ───────────────────────────────
// Stacked layout only. The sheet (ShadeSheet) owns the header and the panel's open state; the results own the
// filters. ResultsTable draws the header's Filters button and this panel into the sheet through this context
// (null anywhere else, where the filters are the usual row of menus).
const SheetContext = React.createContext(null);
const SHEET_TYPE = {
  title: 19,
  body: 15,
  label: 13
};
const sheetChip = on => ({
  minHeight: 40,
  padding: '0 15px',
  borderRadius: 20,
  cursor: 'pointer',
  fontFamily: 'Hanken Grotesk',
  fontSize: SHEET_TYPE.body,
  border: `1.5px solid ${on ? 'var(--espresso)' : 'var(--border)'}`,
  background: on ? 'var(--espresso)' : '#fff',
  color: on ? '#fff' : 'var(--espresso)',
  fontWeight: on ? 600 : 400,
  whiteSpace: 'nowrap'
});
const sheetLink = {
  minHeight: 44,
  padding: '0 6px',
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  flex: 'none',
  fontFamily: 'Hanken Grotesk',
  fontSize: SHEET_TYPE.body,
  fontWeight: 600,
  color: 'var(--blush-deep)'
};
const sheetIcon = {
  flex: 'none',
  width: 44,
  height: 44,
  border: 'none',
  borderRadius: '50%',
  background: 'none',
  cursor: 'pointer',
  fontFamily: 'Hanken Grotesk',
  fontSize: 22,
  lineHeight: 1,
  color: 'var(--espresso)'
};
function SheetTick({
  on
}) {
  return /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 20,
      height: 20,
      borderRadius: 6,
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: `1.5px solid ${on ? 'var(--espresso)' : 'var(--text-muted)'}`,
      background: on ? 'var(--espresso)' : '#fff',
      color: '#fff',
      fontSize: 13,
      lineHeight: 1
    }
  }, on ? '✓' : '');
}
// groups: [{ key, label, note, options:[{ value, label }], active, toggle, clear }]; toggles: [{ label, on, toggle }]
// brands: { all, active, counts, toggle, clear }, on a screen of their own since there can be over a hundred
function SheetFilterPanel({
  groups,
  brands,
  toggles,
  count,
  onClearAll,
  onClose
}) {
  const [brandsOpen, setBrandsOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  // Picked brands lead the list; the order is set when it opens, so rows don't move as they're tapped
  const [lead, setLead] = React.useState([]);
  const first = React.useRef(null),
    body = React.useRef(null),
    brandRow = React.useRef(null);
  useBackToClose(onClose);
  useBackToClose(() => closeBrands(), brandsOpen);
  React.useEffect(() => {
    first.current?.focus({
      preventScroll: true
    });
  }, [brandsOpen]);
  React.useEffect(() => {
    if (brandsOpen && body.current) body.current.scrollTop = 0;
  }, [query, brandsOpen]);
  function openBrands() {
    setLead(brands.active);
    setQuery('');
    setBrandsOpen(true);
  }
  function closeBrands() {
    setBrandsOpen(false);
    setTimeout(() => brandRow.current?.focus(), 0);
  }
  const listed = query.trim() ? searchBrands(query, brands.all) : [...lead.filter(b => brands.all.includes(b)), ...brands.all.filter(b => !lead.includes(b))];
  const section = {
    padding: '14px 0',
    borderBottom: '1px solid var(--border)'
  };
  const heading = {
    fontFamily: 'Hanken Grotesk',
    fontSize: SHEET_TYPE.body,
    fontWeight: 600,
    color: 'var(--espresso)'
  };
  const groupEl = g => /*#__PURE__*/React.createElement("div", {
    key: g.key,
    role: "group",
    "aria-label": g.label,
    style: section
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 24,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: heading
  }, g.label), g.active.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": `Clear ${g.label}`,
    onClick: g.clear,
    style: {
      ...sheetLink,
      margin: '-10px 0'
    }
  }, "Clear")), g.note && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: SHEET_TYPE.label,
      lineHeight: 1.4,
      color: 'var(--espresso-mid)',
      margin: '0 0 10px'
    }
  }, g.note), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 8
    }
  }, g.options.map(o => {
    const on = g.active.includes(o.value);
    return /*#__PURE__*/React.createElement("button", {
      key: o.value,
      type: "button",
      "aria-pressed": on,
      onClick: () => g.toggle(o.value),
      style: sheetChip(on)
    }, o.label);
  })));
  const anyOn = groups.some(g => g.active.length) || brands.active.length > 0 || toggles.some(t => t.clears && t.on);
  return /*#__PURE__*/React.createElement("div", {
    className: "sheet-filters",
    role: "dialog",
    "aria-label": brandsOpen ? 'Brands' : 'Filters',
    onKeyDown: e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (brandsOpen) closeBrands();else onClose();
      }
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: brandsOpen ? '10px 12px 6px 6px' : '10px 8px 6px 16px',
      borderBottom: brandsOpen ? 'none' : '1px solid var(--border)'
    }
  }, brandsOpen && /*#__PURE__*/React.createElement("button", {
    ref: first,
    type: "button",
    "aria-label": "Back to filters",
    onClick: closeBrands,
    style: sheetIcon
  }, "\u2039"), /*#__PURE__*/React.createElement("h3", {
    style: {
      flex: 1,
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: SHEET_TYPE.title,
      lineHeight: 1.1
    }
  }, brandsOpen ? 'Brand' : 'Filters'), brandsOpen ? brands.active.length > 0 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: brands.clear,
    style: sheetLink
  }, `Clear ${brands.active.length}`) : anyOn && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClearAll,
    style: sheetLink
  }, "Clear all"), !brandsOpen && /*#__PURE__*/React.createElement("button", {
    ref: first,
    type: "button",
    "aria-label": "Close filters",
    onClick: onClose,
    style: sheetIcon
  }, "\xD7")), brandsOpen && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      padding: '0 16px 12px',
      borderBottom: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "search",
    value: query,
    onChange: e => setQuery(e.target.value),
    placeholder: "Search brands",
    "aria-label": "Search brands",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      height: 44,
      padding: '0 16px',
      borderRadius: 22,
      border: '1.5px solid var(--border)',
      background: 'var(--cream)',
      color: 'var(--espresso)',
      fontFamily: 'Hanken Grotesk',
      fontSize: 16
    }
  })), /*#__PURE__*/React.createElement("div", {
    ref: body,
    className: "sheet-filters-scroll",
    style: {
      flex: 1,
      minHeight: 0,
      overflowY: 'auto',
      padding: '0 16px'
    }
  }, brandsOpen ? listed.length ? listed.map(b => {
    const on = brands.active.includes(b);
    return /*#__PURE__*/React.createElement("button", {
      key: b,
      type: "button",
      role: "checkbox",
      "aria-checked": on,
      onClick: () => brands.toggle(b),
      style: {
        width: '100%',
        minHeight: 46,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: 0,
        textAlign: 'left',
        cursor: 'pointer',
        border: 'none',
        borderBottom: '1px solid var(--cream-dark)',
        background: 'none',
        fontFamily: 'Hanken Grotesk',
        fontSize: SHEET_TYPE.body,
        fontWeight: on ? 600 : 400,
        color: 'var(--espresso)'
      }
    }, /*#__PURE__*/React.createElement(SheetTick, {
      on: on
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, brandName(b))), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: SHEET_TYPE.label,
        fontWeight: 400,
        color: 'var(--espresso-mid)'
      }
    }, brands.counts[b] || 0));
  }) : /*#__PURE__*/React.createElement("p", {
    style: {
      padding: '20px 0',
      fontSize: SHEET_TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, "No brands match.") : /*#__PURE__*/React.createElement(React.Fragment, null, groups.filter(g => g.key === 'price').map(groupEl), brands.all.length > 1 || brands.active.length ? /*#__PURE__*/React.createElement("div", {
    style: {
      ...section,
      padding: brands.active.length ? '4px 0 14px' : '4px 0'
    }
  }, /*#__PURE__*/React.createElement("button", {
    ref: brandRow,
    type: "button",
    onClick: openBrands,
    style: {
      width: '100%',
      minHeight: 44,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 0,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      ...heading
    }
  }, /*#__PURE__*/React.createElement("span", null, "Brand"), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      fontWeight: 400,
      color: 'var(--espresso-mid)'
    }
  }, brands.active.length ? `${brands.active.length} selected` : 'All', /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      fontSize: 22,
      lineHeight: 1
    }
  }, "\u203A"))), brands.active.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 4
    }
  }, brands.active.map(b => /*#__PURE__*/React.createElement("button", {
    key: b,
    type: "button",
    "aria-label": `Remove ${brandName(b)}`,
    onClick: () => brands.toggle(b),
    style: sheetChip(true)
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(b)), " ", /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      marginLeft: 4
    }
  }, "\xD7"))))) : null, groups.filter(g => g.key !== 'price').map(groupEl), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '6px 0'
    }
  }, toggles.map(t => /*#__PURE__*/React.createElement("button", {
    key: t.label,
    type: "button",
    role: "checkbox",
    "aria-checked": t.on,
    onClick: t.toggle,
    style: {
      width: '100%',
      minHeight: 44,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: 0,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: SHEET_TYPE.body,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(SheetTick, {
    on: t.on
  }), t.label))))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      padding: '10px 16px calc(12px + env(safe-area-inset-bottom))',
      borderTop: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    style: {
      ...EXPLORER_CTA,
      width: '100%',
      minHeight: 46
    }
  }, count ? `Show ${count} ${count === 1 ? 'result' : 'results'}` : 'No results')));
}

// ── Results scroll depth ─────────────────────────────────────────────────────
// results_scroll: how far down a set of results visitors scroll. Each depth (25, 50, 75 and 100, the last card)
// is sent at most once per set of results (a new color), with the tool and how many results were showing.
// Depths already in view when the results appear aren't sent, only ones reached by scrolling. For the first
// moment after new results the app may still be moving them (phones scroll the results into view, the chart's
// sheet slides up), so scrolls then count as part of what was already in view.
// The list scrolls in a different place per tool (the page, the results column, the chart's sheet), so cards
// are measured against the screen and any box around them that clips, not against one scroller.
const SCROLL_DEPTHS = [25, 50, 75, 100];
const SCROLL_SETTLE_MS = 1200;
function cardsInView(list) {
  const cards = list.children;
  let bottom = window.innerHeight;
  for (let el = list.parentElement; el && el !== document.body; el = el.parentElement) {
    if (/auto|scroll|hidden/.test(getComputedStyle(el).overflowY)) bottom = Math.min(bottom, el.getBoundingClientRect().bottom);
  }
  // Cards run in rows from the top, so the ones whose bottom edge has come into view are a run from the first
  let lo = 0,
    hi = cards.length;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (cards[mid].getBoundingClientRect().bottom <= bottom + 1) lo = mid + 1;else hi = mid;
  }
  return lo;
}
function useResultsScroll(listRef, setKey, count, uiSource) {
  const latest = React.useRef({});
  latest.current = {
    count,
    uiSource
  };
  useEffect(() => {
    const done = new Set(),
      settleUntil = performance.now() + SCROLL_SETTLE_MS;
    const reached = () => {
      const list = listRef.current,
        n = latest.current.count;
      if (!list || !n) return [];
      const k = cardsInView(list);
      return SCROLL_DEPTHS.filter(d => k >= Math.ceil(n * d / 100));
    };
    let frame = 0;
    const check = () => {
      frame = 0;
      const settling = performance.now() < settleUntil;
      for (const d of reached()) {
        if (done.has(d)) continue;
        done.add(d);
        if (!settling) window.gtag?.('event', 'results_scroll', {
          percent_scrolled: d,
          ui_source: latest.current.uiSource,
          result_count: latest.current.count
        });
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const first = requestAnimationFrame(check),
      settled = setTimeout(check, SCROLL_SETTLE_MS - 50);
    window.addEventListener('scroll', onScroll, {
      capture: true,
      passive: true
    });
    return () => {
      window.removeEventListener('scroll', onScroll, {
        capture: true
      });
      cancelAnimationFrame(first);
      cancelAnimationFrame(frame);
      clearTimeout(settled);
    };
  }, [setKey]);
}

// ── Results Table ─────────────────────────────────────────────────────────────
// ── Filters in the link ───────────────────────────────────────────────────────
// Result filters ride along in the URL so a filtered view can be shared:
//   &price=1&price=2 ($ and $$)  &fbrand=dior  &finish=Matte  &format=Lip+Gloss
//   &tone=cool  &lasting=1  &discontinued=show
// (fbrand, not brand: ?brand= already names the lipstick in a dupe link)
const FILTER_PARAMS = ['price', 'fbrand', 'finish', 'format', 'tone', 'lasting', 'discontinued'];
const PRICE_TIERS = ['$', '$$', '$$$', '$$$$'];
// Lip crayons are filtered with bullets, under one "Bullet & Crayon" option
const formatGroup = f => f === 'Lip Crayon' ? 'Bullet Lipstick' : f;
// The Format menu drops the leading "Lip" ("Gloss", "Oil"); the product card shows the product's own type
const FORMAT_MENU_LABELS = {
  'Bullet Lipstick': 'Bullet & Crayon'
};
const formatMenuLabel = f => FORMAT_MENU_LABELS[f] || f.replace(/^Lip /, '');
// The catalogue files metallic finishes under Shimmer
const finishMenuLabel = f => f === 'Shimmer' ? 'Shimmer & Metallic' : f;
function filterParamsFrom(search) {
  return [...new URLSearchParams(search)].filter(([k]) => FILTER_PARAMS.includes(k));
}

// Samples side by side in one swatch
const stripes = xs => `linear-gradient(90deg, ${xs.map((x, i) => `${x.hex} ${i / xs.length * 100}% ${(i + 1) / xs.length * 100}%`).join(', ')})`;
const NO_PICKS = [null, null, null];
// All samples together: how many lipsticks show before "See all". Each sample's closest ones, so the
// first screen holds no loose matches, one per brand where there are enough
const PHOTO_QUICK = 12;
function closestPerSample(list, samples) {
  if (list.length <= PHOTO_QUICK) return list;
  const each = Math.floor(PHOTO_QUICK / samples.length),
    picked = new Set(),
    brands = new Set();
  const ranked = [...list].sort((a, b) => a.distance - b.distance);
  const take = (pool, n, anyBrand) => {
    for (const p of pool) {
      if (n <= 0) break;
      if (picked.has(p) || !anyBrand && brands.has(p.brand)) continue;
      picked.add(p);
      brands.add(p.brand);
      n--;
    }
  };
  samples.forEach(x => take(ranked.filter(p => p.near === x.i), each));
  take(ranked, PHOTO_QUICK - picked.size);
  take(ranked, PHOTO_QUICK - picked.size, true);
  return list.filter(p => picked.has(p));
}
function ResultsTable({
  selectedColor,
  matches,
  totalProducts,
  pinnedItems,
  togglePin,
  wishlist,
  toggleWishlist,
  toneRamp,
  toneIdx,
  setToneIdx,
  initialFilterParams,
  presetFilters,
  onFiltersChange,
  hideHeader,
  hideMatch,
  keepFilters,
  onCount,
  linkUrl,
  photoChips,
  onPhotoChip
}) {
  const sheet = React.useContext(SheetContext); // the color chart's results sheet on phones, else null
  const samples = selectedColor?.samples; // set when a photo's samples are shown together
  const uiSource = samples ? 'photo_all' : DETAIL_SOURCES[selectedColor?.id] || 'wheel';
  const sampleKey = samples?.map(x => x.hex).join();
  const [activeBrands, setActiveBrands] = React.useState([]);
  const [activeTones, setActiveTones] = React.useState([]);
  const [activeTiers, setActiveTiers] = React.useState([]);
  const [activeFinishes, setActiveFinishes] = React.useState([]);
  const [activeFormats, setActiveFormats] = React.useState([]);
  const [hideDiscontinued, setHideDiscontinued] = React.useState(true);
  const [longLasting, setLongLasting] = React.useState(false);
  const [openFilter, setOpenFilter] = React.useState(null);
  // The Brand menu's search; cleared whenever the menu closes
  const [brandSearch, setBrandSearch] = React.useState('');
  React.useEffect(() => {
    if (openFilter !== 'Brand') setBrandSearch('');
  }, [openFilter]);
  // The result whose detail view is open, if any
  const [openProduct, setOpenProduct] = React.useState(null);
  React.useEffect(() => {
    setOpenProduct(null);
  }, [selectedColor?.id, selectedColor?.hex, sampleKey]);
  // position: the card's place in the list as shown (1 = closest), so we can see whether only the top few are opened
  function openDetail(p, position) {
    window.gtag?.('event', 'view_match_detail', {
      brand: p.brand,
      shade: p.shade,
      position,
      ui_source: uiSource
    });
    setOpenProduct(p);
  }

  // Filters the page was opened with (a shared link), waiting for the first results to apply to
  const linkFilters = React.useRef(initialFilterParams || []);
  // Reset filters when selection changes (hideDiscontinued persists as a standing preference).
  // The first selection takes the link's filters instead. With keepFilters (the color wheel)
  // they stay on from one color to the next, but still reset on arriving from another tab.
  const keptBefore = React.useRef(false);
  // Set while the link's filters are on their way into state, so the URL isn't cleared of them in between
  const applyingLink = React.useRef(false);
  // A popular shade picked in the dupe finder brings its own filters (presetFilters), taken once
  React.useEffect(() => {
    const fromLink = !selectedColor ? null : linkFilters.current?.length ? linkFilters.current : presetFilters?.current;
    if (selectedColor) {
      linkFilters.current = null;
      if (presetFilters) presetFilters.current = null;
    }
    applyingLink.current = !!fromLink?.length;
    const keep = keepFilters && keptBefore.current && !fromLink;
    keptBefore.current = keepFilters;
    if (keep) {
      setOpenFilter(null);
      return;
    }
    const got = key => (fromLink || []).filter(([k]) => k === key).map(([, v]) => v);
    setActiveBrands(got('fbrand'));
    setActiveTones(got('tone'));
    setActiveFinishes(got('finish'));
    setActiveFormats(got('format'));
    setActiveTiers(got('price').map(n => PRICE_TIERS[n - 1]).filter(Boolean));
    setLongLasting(got('lasting').includes('1'));
    if (got('discontinued').includes('show')) setHideDiscontinued(false);
    setOpenFilter(null);
  }, [selectedColor?.id, keepFilters]);

  // Tell the app which filters are on, for the URL
  React.useEffect(() => {
    if (linkFilters.current || !onFiltersChange) return;
    if (applyingLink.current) {
      applyingLink.current = false;
      return;
    }
    onFiltersChange([...activeTiers.map(t => ['price', String(PRICE_TIERS.indexOf(t) + 1)]), ...activeBrands.map(b => ['fbrand', b]), ...activeFinishes.map(f => ['finish', f]), ...activeFormats.map(f => ['format', f]), ...activeTones.map(t => ['tone', t]), ...(longLasting ? [['lasting', '1']] : []), ...(hideDiscontinued ? [] : [['discontinued', 'show']])]);
  }, [selectedColor?.id, activeTiers, activeBrands, activeFinishes, activeFormats, activeTones, longLasting, hideDiscontinued]);

  // Classify undertone from LAB hue angle
  function toneOf(p) {
    const lab = p.cielab || p.lab;
    if (!lab || lab.length < 3) return 'neutral';
    const [, a, b] = lab;
    if (a <= 0) return 'neutral';
    const h = Math.atan2(b, a) * 180 / Math.PI;
    if (h < 12) return 'cool';
    if (h > 28) return 'warm';
    return 'neutral';
  }
  const redName = selectedColor ? shadeLabel(selectedColor.hex) : null;
  function tierOf(p) {
    return p.price_tier || '$$';
  }
  function finishOf(p) {
    return (p.finish || '').trim() || 'Unlisted';
  }

  // The filter groups that are on, each with its test and a way to switch just that group off
  const onGroups = [{
    key: 'brand',
    on: activeBrands.length > 0,
    pass: p => activeBrands.includes(p.brand),
    clear: () => setActiveBrands([]),
    label: 'Show all brands'
  }, {
    key: 'undertone',
    on: activeTones.length > 0,
    pass: p => activeTones.includes(toneOf(p)),
    clear: () => setActiveTones([]),
    label: 'Any undertone'
  }, {
    key: 'price_tier',
    on: activeTiers.length > 0,
    pass: p => activeTiers.includes(tierOf(p)),
    clear: () => setActiveTiers([]),
    label: 'Any price'
  }, {
    key: 'finish',
    on: activeFinishes.length > 0,
    pass: p => activeFinishes.includes(finishOf(p)),
    clear: () => setActiveFinishes([]),
    label: 'Any finish'
  }, {
    key: 'format',
    on: activeFormats.length > 0,
    pass: p => activeFormats.includes(formatGroup(p.format)),
    clear: () => setActiveFormats([]),
    label: 'Any format'
  }, {
    key: 'long_lasting',
    on: longLasting,
    pass: p => !!p.long_lasting,
    clear: () => setLongLasting(false),
    label: 'Not only long-lasting'
  }].filter(g => g.on);
  const passesExcept = (p, skip) => onGroups.every(g => g === skip || g.pass(p));
  const shown = p => !hideDiscontinued || !p.discontinued;
  const filtered = matches.filter(p => passesExcept(p, null) && shown(p));
  const [seeAll, setSeeAll] = React.useState(false);
  const [linkCopied, setLinkCopied] = React.useState(false),
    linkTimer = React.useRef(null);
  React.useEffect(() => {
    setSeeAll(false);
  }, [sampleKey]);
  const listed = samples && !seeAll ? closestPerSample(filtered, samples) : filtered;
  React.useEffect(() => {
    onCount?.(selectedColor ? filtered.length : null);
  }, [onCount, selectedColor?.hex, filtered.length]);
  // The sheet's header says how many results the filters leave
  const unfiltered = matches.filter(shown).length,
    setSheetCount = sheet?.setCount;
  React.useEffect(() => {
    setSheetCount?.(matches.length ? {
      n: filtered.length,
      of: unfiltered
    } : null);
    return () => setSheetCount?.(null);
  }, [setSheetCount, filtered.length, unfiltered, matches.length]);
  const listRef = React.useRef(null);
  useResultsScroll(listRef, `${selectedColor?.id}|${selectedColor?.hex}|${sampleKey}|${seeAll}`, listed.length, uiSource);

  // Each menu lists the options that still have matches once the other filters (and hidden
  // discontinued shades) are applied, so picking one never empties the list. A filter that's on
  // stays listed even when nothing has it (kept from the previous color on the wheel), so it can be switched off.
  const facet = key => matches.filter(p => shown(p) && onGroups.every(g => g.key === key || g.pass(p)));
  const brandPool = facet('brand'),
    tonePool = facet('undertone'),
    tierPool = facet('price_tier');
  const finishPool = facet('finish'),
    formatPool = facet('format'),
    lastingPool = facet('long_lasting');
  const allBrands = [...new Set([...brandPool.map(p => p.brand), ...activeBrands])].sort();
  const allTones = [...new Set([...tonePool.map(toneOf), ...activeTones])];
  const TONE_ORDER = ['cool', 'neutral', 'warm'];
  const orderedTones = TONE_ORDER.filter(t => allTones.includes(t));
  const TIER_ORDER = PRICE_TIERS;
  const allTiers = TIER_ORDER.filter(t => activeTiers.includes(t) || tierPool.some(p => tierOf(p) === t));
  const FINISH_ORDER = ['Cream', 'Glossy', 'Matte', 'Satin', 'Semi-Matte', 'Sheer', 'Shimmer', 'Unlisted'];
  const allFinishes = FINISH_ORDER.filter(f => activeFinishes.includes(f) || finishPool.some(p => finishOf(p) === f));
  const FORMAT_ORDER = ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Gloss', 'Lip Stain & Tint', 'Lip Liner & Pencil', 'Lip Oil', 'Lip Balm & Care'];
  const allFormats = FORMAT_ORDER.filter(f => activeFormats.includes(f) || formatPool.some(p => formatGroup(p.format) === f));
  const hasDiscontinued = matches.some(p => p.discontinued);
  // Only worth offering when it would narrow the list (or it's on)
  const offerLongLasting = longLasting || lastingPool.some(p => p.long_lasting) && lastingPool.some(p => !p.long_lasting);

  // When the filters leave nothing, the one group whose removal alone brings back the most matches
  const filtersEmptied = matches.length > 0 && filtered.length === 0;
  const relaxGroup = !filtersEmptied ? null : onGroups.map(g => ({
    g,
    n: matches.filter(p => passesExcept(p, g) && shown(p)).length
  })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)[0]?.g || null;

  // Fire once per filter combination per visit (not once per wheel color it empties)
  const firedEmpty = React.useRef(new Set());
  const emptyCombo = [activeBrands, activeTones, activeTiers, activeFinishes, activeFormats].map(a => a.join(',')).join('|') + `|${longLasting}|${hideDiscontinued}`;
  React.useEffect(() => {
    if (!filtersEmptied || firedEmpty.current.has(emptyCombo)) return;
    firedEmpty.current.add(emptyCombo);
    window.gtag?.('event', 'filter_no_results', {
      brand: activeBrands.join(','),
      undertone: activeTones.join(','),
      price_tier: activeTiers.join(','),
      finish: activeFinishes.join(','),
      format: activeFormats.join(','),
      long_lasting: longLasting,
      still_made: hideDiscontinued,
      ui_source: uiSource,
      hex: selectedColor?.hex || '',
      relax_filter: relaxGroup?.key || ''
    });
  }, [filtersEmptied, emptyCombo]);
  function relaxFilter() {
    window.gtag?.('event', 'relax_filter', {
      filter_type: relaxGroup.key,
      ui_source: uiSource
    });
    relaxGroup.clear();
  }
  if (!selectedColor) return /*#__PURE__*/React.createElement("div", {
    className: "results-empty-state",
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-muted)',
      textAlign: 'center',
      padding: 40
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      letterSpacing: '0.02em'
    }
  }, "Your matches will appear here"));

  // Toggle a brand on/off
  function toggleBrand(b) {
    if (!activeBrands.includes(b)) window.gtag?.('event', 'apply_filter', {
      filter_type: 'brand',
      filter_value: b
    });
    setActiveBrands(prev => prev.includes(b) ? prev.filter(x => x !== b) : [...prev, b]);
  }

  // Apply both filters
  // Toggle a tone on/off
  function toggleTone(t) {
    if (!activeTones.includes(t)) window.gtag?.('event', 'apply_filter', {
      filter_type: 'undertone',
      filter_value: t
    });
    setActiveTones(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  }
  function toggleTier(t) {
    if (!activeTiers.includes(t)) window.gtag?.('event', 'apply_filter', {
      filter_type: 'price_tier',
      filter_value: t
    });
    setActiveTiers(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  }
  function toggleFinish(f) {
    if (!activeFinishes.includes(f)) window.gtag?.('event', 'apply_filter', {
      filter_type: 'finish',
      filter_value: f
    });
    setActiveFinishes(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);
  }
  function toggleDiscontinued() {
    window.gtag?.('event', 'apply_filter', {
      filter_type: 'still_made',
      filter_value: hideDiscontinued ? 'include_discontinued' : 'still_made_only'
    });
    setHideDiscontinued(v => !v);
  }
  function toggleLongLasting() {
    window.gtag?.('event', 'apply_filter', {
      filter_type: 'long_lasting',
      filter_value: longLasting ? 'off' : 'on'
    });
    setLongLasting(v => !v);
  }
  const otherFilters = activeBrands.length + activeTones.length + activeTiers.length + activeFinishes.length + activeFormats.length + (longLasting ? 1 : 0);
  function clearFilters() {
    window.gtag?.('event', 'clear_filters', {
      filter_count: otherFilters
    });
    setActiveBrands([]);
    setActiveTones([]);
    setActiveTiers([]);
    setActiveFinishes([]);
    setActiveFormats([]);
    setLongLasting(false);
  }
  // Matches the other filters keep that are only missing because discontinued shades are hidden
  const hiddenDiscontinued = hideDiscontinued ? matches.filter(p => p.discontinued && passesExcept(p, null)).length : 0;
  const emptyBtn = {
    fontFamily: 'Hanken Grotesk',
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '10px 18px',
    borderRadius: 24,
    border: '1.5px solid var(--espresso)',
    background: '#fff',
    color: 'var(--espresso)',
    cursor: 'pointer'
  };
  function toggleFormat(f) {
    if (!activeFormats.includes(f)) window.gtag?.('event', 'apply_filter', {
      filter_type: 'format',
      filter_value: f
    });
    setActiveFormats(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "results-table",
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0
    }
  }, photoChips && /*#__PURE__*/React.createElement("div", {
    role: "group",
    "aria-label": "Results to show",
    style: {
      display: 'flex',
      gap: 6,
      marginBottom: 12
    }
  }, photoChips.map(c => /*#__PURE__*/React.createElement("button", {
    key: c.key,
    type: "button",
    "data-photo-chip": true,
    "aria-pressed": c.on,
    onClick: () => onPhotoChip(c.key),
    style: {
      flex: '1 1 0',
      minWidth: 0,
      padding: '5px 5px 7px',
      borderRadius: 12,
      background: '#fff',
      cursor: 'pointer',
      touchAction: 'manipulation',
      border: `2px solid ${c.on ? 'var(--espresso)' : 'var(--border)'}`,
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      height: 30,
      borderRadius: 7,
      marginBottom: 5,
      background: c.bg
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontWeight: 600
    }
  }, c.label), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      color: 'var(--text-muted)'
    }
  }, c.matches.filter(p => passesExcept(p, null) && shown(p)).length)))), selectedColor.id === '__photo__' && !photoChips && /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      color: 'var(--espresso)',
      marginBottom: 12
    }
  }, `${filtered.length} match${filtered.length !== 1 ? 'es' : ''}`), !hideHeader && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
      marginBottom: 18,
      padding: '12px 18px',
      background: '#fff',
      borderRadius: 14,
      border: '1px solid var(--border)',
      boxShadow: '0 2px 12px var(--shadow)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 38,
      height: 38,
      borderRadius: 7,
      background: selectedColor.hex,
      boxShadow: `0 3px 10px ${selectedColor.hex}80, inset 0 -2px 4px rgba(0,0,0,0.15)`,
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 180px',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 16,
      fontWeight: 400,
      lineHeight: 1.15
    }
  }, selectedColor.name, selectedColor.tag && /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      color: 'var(--text-muted)',
      marginLeft: 8
    }
  }, selectedColor.tag)), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      marginTop: 2,
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.05em'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, selectedColor.hex.toUpperCase()), " ", /*#__PURE__*/React.createElement("span", null, `· ${filtered.length} match${filtered.length !== 1 ? 'es' : ''} ranked by color similarity`)), redName && !selectedColor.tag && /*#__PURE__*/React.createElement("p", {
    style: {
      ...RED_LABEL_STYLE,
      marginTop: 6
    }
  }, redName))), toneRamp && toneRamp.ramp.length > 1 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12,
      padding: '9px 12px 10px',
      background: '#fff',
      borderRadius: 12,
      border: '1px solid var(--border)',
      boxShadow: '0 2px 12px var(--shadow)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "group",
    "aria-label": "Lighter and deeper versions of this shade",
    style: {
      display: 'flex',
      gap: 5,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.03em',
      flexShrink: 0
    }
  }, "Lighter"), toneRamp.ramp.map((step, i) => {
    const isAnchor = i === toneRamp.anchorIdx;
    const isActive = i === toneIdx;
    const disabled = !step.hasMatch;
    const lighter = i < toneRamp.anchorIdx;
    const label = isAnchor ? 'Your shade' : lighter ? i === 0 ? 'Lightest' : 'Lighter' : i === toneRamp.ramp.length - 1 ? 'Deepest' : 'Deeper';
    // A step with no lipsticks stays reachable (aria-disabled, not disabled) so its reason can be read out
    return /*#__PURE__*/React.createElement("button", {
      key: step.id,
      onClick: () => {
        if (!disabled) setToneIdx(i);
      },
      "aria-disabled": disabled || undefined,
      "aria-pressed": isActive,
      "aria-label": disabled ? `${label}, no lipsticks this ${lighter ? 'light' : 'deep'}` : label,
      title: disabled ? 'No options available in this shade' : isAnchor ? `${step.name} (your shade)` : step.name,
      style: {
        flex: 1,
        height: 40,
        borderRadius: 7,
        cursor: disabled ? 'not-allowed' : 'pointer',
        padding: 0,
        // Struck through when there is nothing in that shade
        background: disabled ? `linear-gradient(to top right, transparent calc(50% - 1px), var(--espresso) calc(50% - 1px), var(--espresso) calc(50% + 1px), transparent calc(50% + 1px)), ${step.hex}` : step.hex,
        border: isActive ? '2.5px solid var(--espresso)' : '2px solid #fff',
        outline: isAnchor && !isActive ? '1.5px dashed rgba(42,26,20,0.35)' : undefined,
        outlineOffset: isAnchor && !isActive ? -5 : 2,
        boxShadow: isActive ? '0 3px 10px rgba(42,26,20,0.28)' : '0 1px 3px rgba(42,26,20,0.12)',
        transform: isActive ? 'translateY(-2px)' : 'none',
        opacity: disabled ? 0.5 : 1,
        filter: disabled ? 'grayscale(0.7)' : 'none',
        transition: 'all 0.15s'
      }
    });
  }), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.03em',
      flexShrink: 0
    }
  }, "Deeper")), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 16
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontFamily: 'Hanken Grotesk',
      color: 'var(--text-muted)',
      letterSpacing: '0.03em'
    }
  }, toneIdx === toneRamp.anchorIdx ? 'Showing close matches for your exact shade' : /*#__PURE__*/React.createElement("span", null, "Matches for a ", /*#__PURE__*/React.createElement("strong", {
    style: {
      color: 'var(--espresso)',
      fontWeight: 600
    }
  }, toneRamp.ramp[toneIdx]?.name.split('· ')[1] || 'variant'), " version \xB7 ", /*#__PURE__*/React.createElement(NoTr, null, selectedColor.hex.toUpperCase()))), toneIdx !== toneRamp.anchorIdx && /*#__PURE__*/React.createElement("button", {
    onClick: () => setToneIdx(toneRamp.anchorIdx),
    style: {
      fontSize: 11,
      padding: '3px 10px',
      borderRadius: 20,
      border: '1px solid var(--border)',
      background: 'transparent',
      color: 'var(--text-muted)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.04em',
      flexShrink: 0,
      marginLeft: 10
    }
  }, "Reset to my shade")), (() => {
    const noLight = toneRamp.ramp.some((st, i) => !st.hasMatch && i < toneRamp.anchorIdx);
    const noDeep = toneRamp.ramp.some((st, i) => !st.hasMatch && i > toneRamp.anchorIdx);
    if (!noLight && !noDeep) return null;
    return /*#__PURE__*/React.createElement("p", {
      style: {
        marginTop: 4,
        fontSize: 11,
        fontFamily: 'Hanken Grotesk',
        color: 'var(--text-muted)',
        letterSpacing: '0.03em'
      }
    }, `No lipsticks that ${noLight && noDeep ? 'light or that deep' : noLight ? 'light' : 'deep'}`);
  })()), sheet?.button && ReactDOM.createPortal(/*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-haspopup": "dialog",
    "aria-expanded": sheet.filtersOpen,
    onClick: () => sheet.setFiltersOpen(true),
    style: {
      height: 44,
      padding: 0,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      height: 34,
      padding: '0 12px',
      borderRadius: 17,
      boxSizing: 'border-box',
      border: `1.5px solid ${otherFilters ? 'var(--espresso)' : 'var(--border)'}`,
      fontSize: SHEET_TYPE.label,
      fontWeight: 600,
      color: 'var(--espresso)'
    }
  }, "Filters", otherFilters > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: 'var(--espresso)',
      color: '#fff',
      fontSize: 11,
      padding: '1px 6px',
      borderRadius: 20,
      lineHeight: 1.6
    }
  }, otherFilters))), sheet.button), sheet?.panel && sheet.filtersOpen && ReactDOM.createPortal(/*#__PURE__*/React.createElement(SheetFilterPanel, {
    groups: [{
      key: 'price',
      label: 'Price',
      options: allTiers.map(t => ({
        value: t,
        label: t
      })),
      active: activeTiers,
      toggle: toggleTier,
      clear: () => setActiveTiers([])
    }, {
      key: 'format',
      label: 'Format',
      options: allFormats.map(f => ({
        value: f,
        label: formatMenuLabel(f)
      })),
      active: activeFormats,
      toggle: toggleFormat,
      clear: () => setActiveFormats([])
    }, {
      key: 'finish',
      label: 'Finish',
      options: allFinishes.map(f => ({
        value: f,
        label: finishMenuLabel(f)
      })),
      active: activeFinishes,
      toggle: toggleFinish,
      clear: () => setActiveFinishes([]),
      note: allFinishes.includes('Unlisted') && 'Finish isn\'t listed for every product — "Unlisted" includes those.'
    }, {
      key: 'undertone',
      label: 'Undertone',
      options: orderedTones.map(t => ({
        value: t,
        label: t[0].toUpperCase() + t.slice(1)
      })),
      active: activeTones,
      toggle: toggleTone,
      clear: () => setActiveTones([])
    }].filter(g => g.options.length > 1 || g.active.length),
    brands: {
      all: allBrands,
      active: activeBrands,
      toggle: toggleBrand,
      clear: () => setActiveBrands([]),
      counts: brandPool.reduce((n, p) => {
        n[p.brand] = (n[p.brand] || 0) + 1;
        return n;
      }, {})
    },
    toggles: [...(offerLongLasting ? [{
      label: 'Long-lasting',
      on: longLasting,
      toggle: toggleLongLasting,
      clears: true
    }] : []), ...(hasDiscontinued ? [{
      label: 'Hide discontinued',
      on: hideDiscontinued,
      toggle: toggleDiscontinued
    }] : [])],
    count: filtered.length,
    onClearAll: clearFilters,
    onClose: () => sheet.setFiltersOpen(false)
  }), sheet.panel), !sheet && (orderedTones.length >= 1 || allBrands.length > 1 || allTiers.length > 1 || allFormats.length > 1 || hasDiscontinued || otherFilters > 0 || linkUrl) && /*#__PURE__*/React.createElement("div", {
    className: "results-filters",
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "filter-label",
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.1em',
      textTransform: 'uppercase',
      fontFamily: 'Hanken Grotesk',
      marginRight: 2
    }
  }, "Filter"), (allTiers.length > 1 || activeTiers.length > 0) && /*#__PURE__*/React.createElement(FilterDropdown, {
    label: "Price",
    count: activeTiers.length,
    isOpen: openFilter === 'Price',
    onOpen: setOpenFilter,
    onClear: () => setActiveTiers([])
  }, allTiers.map(t => {
    const active = activeTiers.includes(t);
    return /*#__PURE__*/React.createElement("button", {
      key: t,
      onClick: () => toggleTier(t),
      style: {
        fontSize: 11,
        padding: '4px 12px',
        borderRadius: 20,
        border: `1.5px solid ${active ? '#8a6e2e' : 'var(--border)'}`,
        background: active ? 'rgba(138,110,46,0.12)' : 'transparent',
        color: active ? '#8a6e2e' : 'var(--text-muted)',
        cursor: 'pointer',
        fontFamily: 'Hanken Grotesk',
        fontWeight: active ? 600 : 400,
        letterSpacing: '0.04em',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap'
      }
    }, t, active && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 5,
        opacity: 0.6,
        fontSize: 10
      }
    }, "\u2715"));
  })), (allBrands.length > 1 || activeBrands.length > 0) && /*#__PURE__*/React.createElement(FilterDropdown, {
    label: "Brand",
    count: activeBrands.length,
    isOpen: openFilter === 'Brand',
    onOpen: setOpenFilter,
    onClear: () => setActiveBrands([]),
    clearOnTop: allBrands.length > BRAND_SEARCH_MIN,
    header: allBrands.length > BRAND_SEARCH_MIN && /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 10
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "search",
      value: brandSearch,
      onChange: e => setBrandSearch(e.target.value)
      // Focus the box for a mouse, but don't pop up a phone's keyboard on open
      ,
      autoFocus: window.matchMedia?.('(hover: hover)').matches,
      placeholder: "Search brands",
      "aria-label": "Search brands",
      style: {
        flex: 1,
        minWidth: 0,
        boxSizing: 'border-box',
        fontFamily: 'Hanken Grotesk',
        fontSize: 13,
        padding: '7px 12px',
        borderRadius: 20,
        border: '1.5px solid var(--border)',
        background: 'var(--cream)',
        color: 'var(--espresso)',
        outline: 'none'
      }
    }), activeBrands.length > 0 && /*#__PURE__*/React.createElement(FilterClear, {
      onClick: () => setActiveBrands([])
    })), brandSearch.trim() && !searchBrands(brandSearch, allBrands).length && /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 8,
        fontSize: 13,
        color: 'var(--text-muted)',
        fontFamily: 'Hanken Grotesk'
      }
    }, "No brands match."))
  }, (brandSearch.trim()
  // Selected brands stay listed so they can be turned off
  ? [...activeBrands.filter(b => !searchBrands(brandSearch, allBrands).includes(b)), ...searchBrands(brandSearch, allBrands)] : allBrands).map(b => {
    const active = activeBrands.includes(b);
    return /*#__PURE__*/React.createElement("button", {
      key: b,
      onClick: () => toggleBrand(b),
      style: {
        fontSize: 11,
        padding: '4px 12px',
        borderRadius: 20,
        border: `1.5px solid ${active ? 'var(--espresso-mid)' : 'var(--border)'}`,
        background: active ? 'rgba(92,61,48,0.10)' : 'transparent',
        color: active ? 'var(--espresso-mid)' : 'var(--text-muted)',
        cursor: 'pointer',
        fontFamily: 'Hanken Grotesk',
        fontWeight: active ? 500 : 400,
        letterSpacing: '0.04em',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap'
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, brandName(b)), active && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 5,
        opacity: 0.6,
        fontSize: 10
      }
    }, "\u2715"));
  })), (allFormats.length > 1 || activeFormats.length > 0) && /*#__PURE__*/React.createElement(FilterDropdown, {
    label: "Format",
    count: activeFormats.length,
    isOpen: openFilter === 'Format',
    onOpen: setOpenFilter,
    onClear: () => setActiveFormats([])
  }, allFormats.map(f => {
    const active = activeFormats.includes(f);
    return /*#__PURE__*/React.createElement("button", {
      key: f,
      onClick: () => toggleFormat(f),
      style: {
        fontSize: 11,
        padding: '4px 12px',
        borderRadius: 20,
        border: `1.5px solid ${active ? 'var(--espresso-mid)' : 'var(--border)'}`,
        background: active ? 'rgba(92,61,48,0.10)' : 'transparent',
        color: active ? 'var(--espresso-mid)' : 'var(--text-muted)',
        cursor: 'pointer',
        fontFamily: 'Hanken Grotesk',
        fontWeight: active ? 500 : 400,
        letterSpacing: '0.04em',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap'
      }
    }, formatMenuLabel(f), active && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 5,
        opacity: 0.6,
        fontSize: 10
      }
    }, "\u2715"));
  })), (allFinishes.length > 1 || activeFinishes.length > 0) && /*#__PURE__*/React.createElement(FilterDropdown, {
    label: "Finish",
    count: activeFinishes.length,
    isOpen: openFilter === 'Finish',
    onOpen: setOpenFilter,
    onClear: () => setActiveFinishes([])
  }, allFinishes.includes('Unlisted') && /*#__PURE__*/React.createElement("p", {
    style: {
      width: '100%',
      margin: '0 0 2px',
      fontSize: 13,
      color: 'var(--text-muted)',
      lineHeight: 1.35
    }
  }, "Finish isn't listed for every product \u2014 \"Unlisted\" includes those."), allFinishes.map(f => {
    const active = activeFinishes.includes(f);
    const unlisted = f === 'Unlisted';
    return /*#__PURE__*/React.createElement("button", {
      key: f,
      onClick: () => toggleFinish(f),
      style: {
        fontSize: 11,
        padding: '4px 12px',
        borderRadius: 20,
        border: `1.5px ${unlisted ? 'dashed' : 'solid'} ${active ? 'var(--espresso-mid)' : 'var(--border)'}`,
        background: active ? 'rgba(92,61,48,0.10)' : 'transparent',
        color: active ? 'var(--espresso-mid)' : 'var(--text-muted)',
        cursor: 'pointer',
        fontFamily: 'Hanken Grotesk',
        fontWeight: active ? 500 : 400,
        letterSpacing: '0.04em',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap'
      }
    }, finishMenuLabel(f), active && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 5,
        opacity: 0.6,
        fontSize: 10
      }
    }, "\u2715"));
  })), orderedTones.length >= 1 && /*#__PURE__*/React.createElement(FilterDropdown, {
    label: "Undertone",
    count: activeTones.length,
    isOpen: openFilter === 'Undertone',
    onOpen: setOpenFilter,
    onClear: () => setActiveTones([])
  }, orderedTones.map(t => {
    const active = activeTones.includes(t);
    return /*#__PURE__*/React.createElement("button", {
      key: t,
      onClick: () => toggleTone(t),
      style: {
        fontSize: 11,
        padding: '4px 12px',
        borderRadius: 20,
        border: `1.5px solid ${active ? 'var(--espresso-mid)' : 'var(--border)'}`,
        background: active ? 'rgba(92,61,48,0.10)' : 'transparent',
        color: active ? 'var(--espresso-mid)' : 'var(--text-muted)',
        cursor: 'pointer',
        fontFamily: 'Hanken Grotesk',
        letterSpacing: '0.04em',
        textTransform: 'capitalize',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap'
      }
    }, t);
  })), offerLongLasting && /*#__PURE__*/React.createElement("button", {
    "aria-pressed": longLasting,
    onClick: toggleLongLasting,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      fontSize: 11,
      padding: '5px 12px 5px 9px',
      borderRadius: 20,
      border: `1.5px solid ${longLasting ? 'var(--espresso-mid)' : 'var(--border)'}`,
      background: longLasting ? 'rgba(92,61,48,0.08)' : 'transparent',
      color: longLasting ? 'var(--espresso-mid)' : 'var(--text-muted)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontWeight: longLasting ? 500 : 400,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 14,
      height: 14,
      borderRadius: 4,
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: `1.5px solid ${longLasting ? 'var(--espresso-mid)' : 'var(--text-muted)'}`,
      background: longLasting ? 'var(--espresso-mid)' : '#fff',
      color: '#fff',
      fontSize: 10,
      lineHeight: 1
    }
  }, longLasting ? '✓' : ''), "Long-lasting"), hasDiscontinued && /*#__PURE__*/React.createElement("button", {
    "aria-pressed": hideDiscontinued,
    onClick: toggleDiscontinued,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      fontSize: 11,
      padding: '5px 12px 5px 9px',
      borderRadius: 20,
      border: `1.5px solid ${hideDiscontinued ? 'var(--espresso-mid)' : 'var(--border)'}`,
      background: hideDiscontinued ? 'rgba(92,61,48,0.08)' : 'transparent',
      color: hideDiscontinued ? 'var(--espresso-mid)' : 'var(--text-muted)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontWeight: hideDiscontinued ? 500 : 400,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 14,
      height: 14,
      borderRadius: 4,
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: `1.5px solid ${hideDiscontinued ? 'var(--espresso-mid)' : 'var(--text-muted)'}`,
      background: hideDiscontinued ? 'var(--espresso-mid)' : '#fff',
      color: '#fff',
      fontSize: 10,
      lineHeight: 1
    }
  }, hideDiscontinued ? '✓' : ''), "Hide discontinued"), (otherFilters > 0 || linkUrl) && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginLeft: 'auto'
    }
  }, otherFilters > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk'
    }
  }, `${filtered.length} of ${matches.length} shown`), /*#__PURE__*/React.createElement("button", {
    onClick: clearFilters,
    style: {
      fontSize: 11,
      padding: '3px 10px',
      borderRadius: 20,
      border: '1px solid var(--border)',
      background: 'transparent',
      color: 'var(--blush-deep)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.04em'
    }
  }, "Clear all")), linkUrl && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      window.gtag?.('event', 'share_results', {
        method: 'copy_link',
        ui_source: uiSource,
        sample_count: photoChips ? photoChips.length - 1 : 1
      });
      copyText(linkUrl(), () => {
        setLinkCopied(true);
        clearTimeout(linkTimer.current);
        linkTimer.current = setTimeout(() => setLinkCopied(false), 2000);
      });
    },
    style: {
      // Wide enough for both labels, so the row doesn't move when it changes
      minWidth: 78,
      minHeight: 44,
      margin: '-8px 0',
      padding: 0,
      textAlign: 'right',
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      fontWeight: 600,
      textDecoration: linkCopied ? 'none' : 'underline',
      textUnderlineOffset: 3,
      color: 'var(--blush-deep)',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-live": "polite"
  }, linkCopied ? 'Link copied' : 'Copy link')))), /*#__PURE__*/React.createElement("div", {
    className: "results-scroll",
    style: {
      flex: 1,
      overflowY: 'auto'
    }
  }, filtered.length === 0 ? /*#__PURE__*/React.createElement("div", {
    role: "status",
    style: {
      padding: '32px 16px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      lineHeight: 1.5,
      color: 'var(--text-body)'
    }
  }, !hiddenDiscontinued ? relaxGroup?.key === 'brand' && activeBrands.length === 1 ? /*#__PURE__*/React.createElement(React.Fragment, null, "No ", /*#__PURE__*/React.createElement(NoTr, null, brandName(activeBrands[0])), " matches for this color.") : 'No matches for the selected filters.' : hiddenDiscontinued === 1 ? otherFilters ? 'The only match for these filters is discontinued.' : 'The only match here is discontinued.' : otherFilters ? `The ${hiddenDiscontinued} matches for these filters are discontinued.` : `All ${hiddenDiscontinued} matches here are discontinued.`), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 10
    }
  }, hiddenDiscontinued > 0 && /*#__PURE__*/React.createElement("button", {
    onClick: toggleDiscontinued,
    style: emptyBtn
  }, "Show discontinued"), relaxGroup && /*#__PURE__*/React.createElement("button", {
    onClick: relaxFilter,
    style: emptyBtn
  }, relaxGroup.label), otherFilters > 0 && !(relaxGroup && onGroups.length === 1) && /*#__PURE__*/React.createElement("button", {
    onClick: clearFilters,
    style: emptyBtn
  }, "Clear filters"))) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("ul", {
    ref: listRef,
    "aria-label": samples ? `${listed.length} lipstick matches, lightest to darkest` : `${filtered.length} closest lipstick matches, ordered by closeness`,
    style: {
      listStyle: 'none',
      margin: 0,
      padding: 0,
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))',
      gap: 10
    }
  }, listed.map((p, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, /*#__PURE__*/React.createElement(MatchCard, {
    p: p,
    wishlist: wishlist,
    toggleWishlist: toggleWishlist,
    pinnedItems: pinnedItems,
    togglePin: togglePin,
    onOpen: () => openDetail(p, i + 1),
    hideMatch: hideMatch
  })))), listed.length < filtered.length &&
  /*#__PURE__*/
  // The full list is sorted again from its lightest, so go back to its top
  React.createElement("button", {
    type: "button",
    className: "photo-all",
    onClick: () => {
      setSeeAll(true);
      window.gtag?.('event', 'photo_see_all', {
        result_count: filtered.length
      });
      requestAnimationFrame(() => listRef.current?.scrollIntoView({
        block: 'start'
      }));
    }
  }, `See all ${filtered.length}`))), openProduct && /*#__PURE__*/React.createElement(MatchDetail, {
    p: openProduct
    // A photo's matches are compared with the shade they're closest to, in the sample they're closest to
    ,
    source: openProduct.from ? {
      ...selectedColor,
      ...samples?.find(x => x.i === openProduct.near),
      hex: openProduct.from
    } : DETAIL_SOURCES[selectedColor?.id] ? selectedColor : null,
    onClose: () => setOpenProduct(null),
    wishlist: wishlist,
    toggleWishlist: toggleWishlist,
    pinnedItems: pinnedItems,
    togglePin: togglePin,
    hideMatch: hideMatch
  }));
}

// ── Tweaks Panel ──────────────────────────────────────────────────────────────
function TweaksPanel({
  tweaks,
  setTweak,
  onClose
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'fixed',
      bottom: 24,
      right: 24,
      zIndex: 200,
      background: '#fff',
      borderRadius: 16,
      border: '1px solid var(--border)',
      boxShadow: '0 8px 32px rgba(42,26,20,0.16)',
      padding: 24,
      width: 240,
      fontFamily: 'Hanken Grotesk',
      fontSize: 13
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 16,
      fontWeight: 400
    }
  }, "Tweaks"), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      fontSize: 18,
      color: 'var(--text-muted)'
    }
  }, "\xD7")), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'block',
      marginBottom: 6,
      color: 'var(--text-muted)',
      fontSize: 11,
      letterSpacing: '0.08em',
      textTransform: 'uppercase'
    }
  }, "\u0394E Band"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 18
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 0.5,
    max: 10,
    step: 0.25,
    value: tweaks.maxDeltaE,
    onChange: e => setTweak('maxDeltaE', +e.target.value),
    style: {
      flex: 1,
      accentColor: 'var(--blush)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 32,
      textAlign: 'center',
      color: 'var(--espresso)',
      fontWeight: 500
    }
  }, tweaks.maxDeltaE)), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'block',
      marginBottom: 6,
      color: 'var(--text-muted)',
      fontSize: 11,
      letterSpacing: '0.08em',
      textTransform: 'uppercase'
    }
  }, "Accent Color"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, ['#C87890', '#C4A060', '#7090A0', '#A87060', '#8090C0'].map(c => /*#__PURE__*/React.createElement("button", {
    key: c,
    onClick: () => setTweak('accentColor', c),
    style: {
      width: 28,
      height: 28,
      borderRadius: '50%',
      background: c,
      border: 'none',
      cursor: 'pointer',
      boxShadow: tweaks.accentColor === c ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : '0 1px 4px rgba(42,26,20,0.15)'
    }
  }))));
}

// ── Shareable Image (Instagram-friendly) ──────────────────────────────────────
// Site URL printed on the shared card so it can be scanned / typed back in.
const SITE_URL = 'lipstickcolorfinder.com';

// Route a URL through a CORS-friendly image proxy. Many retailer CDNs (Sephora,
// ilmakiage, …) serve product photos without an Access-Control-Allow-Origin
// header, so they can't be drawn onto an exportable canvas directly. wsrv.nl
// re-serves the same image with permissive CORS.
// CORS-enabled mirrors to try when a host doesn't send CORS headers itself.
// wsrv.nl covers most hosts; Sephora blocks it, but i0.wp.com (Jetpack's image
// CDN) can fetch Sephora. It takes a bare host+path, without the source query.
function corsProxies(url) {
  // bg=white: a transparent PNG would otherwise come back on black
  const proxies = ['https://wsrv.nl/?url=' + encodeURIComponent(url) + '&output=jpg&bg=white'];
  try {
    const u = new URL(url);
    proxies.push('https://i0.wp.com/' + u.host + u.pathname);
  } catch {}
  return proxies;
}

// Load one image cross-origin so it can be painted onto a canvas without
// tainting it. Tries the source directly first, then each proxy in turn;
// resolves to null (never rejects) if none work or it takes too long.
function loadCorsImage(url) {
  return new Promise(resolve => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    const fallbacks = corsProxies(url);
    let settled = false;
    const done = v => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(v);
      }
    };
    const timer = setTimeout(() => done(null), 8000);
    img.onload = () => done(img);
    img.onerror = () => {
      if (!fallbacks.length) {
        done(null);
        return;
      }
      img.src = fallbacks.shift();
    };
    img.src = url;
  });
}

// Preload every wishlist product photo. Returns an array aligned with `wishlist`
// (null where there's no image or the host blocked cross-origin use).
async function loadWishlistImages(wishlist) {
  await window.requestLipstickImages?.(wishlist);
  return Promise.all(wishlist.map(p => loadCorsImage(getProductImage(p))));
}

// The site's lips (same shape as favicon.svg and the share cards), drawn on the
// shortlist card. Its box runs x 1..99, y 3..68.
const SHARE_LIP = typeof Path2D !== 'undefined' ? new Path2D('M1 34C8 20 20 3 34 3C42 3 46 9 50 12C54 9 58 3 66 3C80 3 92 20 99 34C82 33 66 30 50 32C34 30 18 33 1 34Z M2 37C18 38 34 37 50 38C66 37 82 38 98 37C90 56 72 68 50 68C28 68 10 56 2 37Z') : null;
const SHARE_LIP_RATIO = 65 / 98;

// Draws a 4:5 portrait card (1080×1350) of the user's wishlist to a canvas,
// then lets them preview, download, or copy it to clipboard. Dark background,
// a row of lips in the list's own shades, and one tile per shade: its photo
// over a band of its color with the name and brand.
// `images` is the aligned array from loadWishlistImages (optional).
function drawShareImage(canvas, wishlist, images) {
  const W = 1080,
    H = 1350,
    M = 40;
  const INK = '#2A1A14',
    CREAM = '#FBF7F2';
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const n = wishlist.length;
  function lip(x, y, w, color, alpha = 1) {
    const s = w / 98;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x - s, y - 3 * s);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.fill(SHARE_LIP);
    ctx.restore();
  }
  const onColor = hex => luminance(hex) > 0.62 ? INK : '#FFFFFF';
  // Largest font size (down to min) at which the text fits, then clipped with …
  function fit(text, maxW, font, size, min) {
    while (size > min) {
      ctx.font = font(size);
      if (ctx.measureText(text).width <= maxW) break;
      size -= 1;
    }
    ctx.font = font(size);
    return clipToWidth(ctx, text, maxW);
  }
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  // Row of lips across the top, cycling through the list's shades
  const lipW = 54,
    lipCount = 12,
    lipStep = (W - 2 * M) / lipCount;
  for (let i = 0; i < lipCount; i++) {
    lip(M + i * lipStep + (lipStep - lipW) / 2, 34, lipW, wishlist[i % n].hex);
  }

  // Title + count/date
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = CREAM;
  ctx.font = '400 68px "Gloock", serif';
  ctx.fillText('my lipstick shortlist', W / 2, 160);
  ctx.fillStyle = '#C9B3A6';
  ctx.font = '500 22px "Hanken Grotesk", sans-serif';
  const subtitle = `${n} ${n === 1 ? 'shade' : 'shades'}  ·  ${new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })}`;
  ctx.fillText(subtitle, W / 2, 200);

  // ── Tiles ────────────────────────────────────────────────────────────────
  const gTop = 236,
    gBot = H - 116;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const gap = cols >= 4 ? 12 : 18;
  const cw = (W - 2 * M - gap * (cols - 1)) / cols;
  // Tiles stop at 1.3× as tall as wide so photos aren't cropped to strips;
  // a short grid sits in the middle of the space.
  const ch = Math.min(cw * 1.3, (gBot - gTop - gap * (rows - 1)) / rows);
  const gY = gTop + (gBot - gTop - rows * ch - gap * (rows - 1)) / 2;
  const sc = Math.min(1.25, Math.max(0.6, cw / 400));
  const band = Math.min(ch * 0.45, Math.max(86, 100 * sc));
  for (let i = 0; i < n; i++) {
    const p = wishlist[i];
    const row = Math.floor(i / cols),
      inRow = Math.min(cols, n - row * cols);
    const x = M + (cols - inRow) * (cw + gap) / 2 + i % cols * (cw + gap);
    const y = gY + row * (ch + gap);
    const photoH = ch - band;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 18);
    ctx.clip();
    ctx.fillStyle = p.hex;
    ctx.fillRect(x, y, cw, ch);
    const img = images && images[i];
    if (img) {
      // Cover the photo area, on white so transparent photos keep a plain
      // background instead of showing the shade color through
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, cw, photoH);
      const s = Math.max(cw / img.naturalWidth, photoH / img.naturalHeight);
      const dw = img.naturalWidth * s,
        dh = img.naturalHeight * s;
      // Pinned to the top, so a tall photo loses its bottom rather than the
      // bullet or pencil tip; clipped so the cut edge doesn't spill over the band
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cw, photoH);
      ctx.clip();
      ctx.drawImage(img, x + (cw - dw) / 2, y, dw, dh);
      ctx.restore();
    } else {
      // No photo: a faded lip on the shade's color
      const lw = Math.min(cw * 0.5, photoH * 0.8 / SHARE_LIP_RATIO);
      lip(x + (cw - lw) / 2, y + (photoH - lw * SHARE_LIP_RATIO) / 2, lw, onColor(p.hex), 0.3);
    }
    const fg = onColor(p.hex);
    const tx = x + 18 * sc,
      tw = cw - 36 * sc;
    ctx.textAlign = 'left';
    ctx.fillStyle = fg;
    ctx.fillText(fit(favShade(p), tw, s => `400 ${s}px "Gloock", serif`, Math.max(26, Math.round(38 * sc)), 18), tx, y + photoH + band * 0.46);
    ctx.globalAlpha = 0.85;
    ctx.fillText(fit(favBrand(p), tw, s => `600 ${s}px "Hanken Grotesk", sans-serif`, Math.max(15, Math.round(18 * sc)), 12), tx, y + photoH + band * 0.78);
    ctx.restore();
  }

  // ── Footer: credit + site link ─────────────────────────────────────────────
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = CREAM;
  ctx.font = '500 24px "Hanken Grotesk", sans-serif';
  ctx.fillText('made with Lipstick Color Finder', W / 2, H - 62);
  ctx.fillStyle = '#E7A9BF';
  ctx.font = '600 24px "Hanken Grotesk", sans-serif';
  ctx.fillText(SITE_URL, W / 2, H - 30);
}

// Truncate text with an ellipsis to fit a max width.
function clipToWidth(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) {
    s = s.slice(0, -1);
  }
  return s + '…';
}
function ShareImageModal({
  wishlist,
  onClose
}) {
  const canvasRef = React.useRef(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(true);
  const dialogRef = useDialog(onClose);
  React.useEffect(() => {
    let cancelled = false;
    // Make sure custom fonts are loaded before drawing
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const imagesP = loadWishlistImages(wishlist);
    const paint = images => {
      if (cancelled || !canvasRef.current) return;
      drawShareImage(canvasRef.current, wishlist, images);
      setBusy(false);
    };
    ready.then(async () => {
      // Draw once fonts + photos are ready, but don't wait forever on a slow
      // proxied image — show the card after a short grace period and redraw
      // with the full set when the stragglers arrive.
      const grace = new Promise(res => setTimeout(() => res('grace'), 2500));
      const first = await Promise.race([imagesP, grace]);
      paint(first === 'grace' ? [] : first);
      if (first === 'grace') paint(await imagesP);
    });
    return () => {
      cancelled = true;
    };
  }, [wishlist]);
  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-lipstick-shortlist-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      URL.revokeObjectURL(url);
      window.gtag?.('event', 'share_wishlist', {
        method: 'image_save',
        item_count: wishlist.length
      });
      setStatus('Saved!');
      setTimeout(() => setStatus(null), 2200);
    }, 'image/png');
  }
  async function copyImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      if (!blob || !navigator.clipboard || !window.ClipboardItem) {
        setStatus('Copy not supported — use Save');
        setTimeout(() => setStatus(null), 2500);
        return;
      }
      await navigator.clipboard.write([new window.ClipboardItem({
        'image/png': blob
      })]);
      window.gtag?.('event', 'share_wishlist', {
        method: 'image_copy',
        item_count: wishlist.length
      });
      setStatus('Image copied!');
      setTimeout(() => setStatus(null), 2200);
    } catch (e) {
      setStatus('Copy failed — try Save');
      setTimeout(() => setStatus(null), 2500);
    }
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: 'fixed',
      inset: 0,
      background: 'rgba(42,26,20,0.55)',
      zIndex: 300,
      backdropFilter: 'blur(4px)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 301,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Share your shortlist",
    style: {
      background: 'var(--cream)',
      borderRadius: 20,
      boxShadow: '0 24px 60px rgba(42,26,20,0.32)',
      padding: '28px 32px 24px',
      maxWidth: 520,
      width: '100%',
      maxHeight: '92vh',
      display: 'flex',
      flexDirection: 'column',
      gap: 18,
      pointerEvents: 'auto',
      animation: 'fadeUp 0.25s ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "\uD83D\uDCF8"), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 20,
      color: 'var(--espresso)'
    }
  }, "Share your shortlist"), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    "aria-label": "Close",
    style: {
      marginLeft: 'auto',
      width: 32,
      height: 32,
      borderRadius: '50%',
      border: '1px solid var(--border)',
      background: '#fff',
      cursor: 'pointer',
      color: 'var(--text-muted)',
      fontSize: 14
    }
  }, "\u2715")), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk',
      lineHeight: 1.5,
      marginTop: -4
    }
  }, "A portrait card sized for Instagram (4:5), with each lipstick photo, its shade, and a link back to ", SITE_URL, ". Save it and post it to your story, feed, or send it to a friend."), /*#__PURE__*/React.createElement("div", {
    style: {
      background: '#2A1A14',
      borderRadius: 14,
      padding: 10,
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      minHeight: 200
    }
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: canvasRef,
    style: {
      width: '100%',
      height: 'auto',
      maxHeight: '58vh',
      objectFit: 'contain',
      borderRadius: 8,
      display: 'block',
      opacity: busy ? 0 : 1,
      transition: 'opacity 0.2s'
    }
  }), busy && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      color: '#FAF6F1',
      fontSize: 14
    }
  }, "Composing your card\u2026")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: download,
    style: {
      flex: 1,
      padding: '14px',
      borderRadius: 12,
      border: 'none',
      background: 'var(--espresso)',
      color: 'var(--cream)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.08em',
      textTransform: 'uppercase'
    }
  }, "\u2B07  Save image"), /*#__PURE__*/React.createElement("button", {
    onClick: copyImage,
    style: {
      flex: 1,
      padding: '14px',
      borderRadius: 12,
      border: '1.5px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.08em',
      textTransform: 'uppercase'
    }
  }, "\uD83D\uDCCB  Copy image")), status && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      color: 'var(--blush-deep)',
      fontFamily: 'Hanken Grotesk',
      textAlign: 'center',
      letterSpacing: '0.06em'
    }
  }, status), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      color: 'var(--text-muted)',
      fontFamily: 'Hanken Grotesk',
      textAlign: 'center',
      marginTop: -4
    }
  }, "Tip: on mobile, long-press the saved image to share it directly to Instagram or other apps."))));
}

// ── "new" tag on the Guides links ─────────────────────────────────────────────
// A small pill badge that overlaps the link's top-right corner (the link needs
// position:relative). Switches itself off after GUIDES_NEW_UNTIL so it can't
// go stale.
const GUIDES_NEW_UNTIL = new Date('2026-12-15T23:59:59-05:00');
// The pill's look, shared with the Discontinued tag on the dupe finder card
const PILL_TAG = {
  fontFamily: "'Hanken Grotesk', sans-serif",
  fontWeight: 500,
  fontSize: 9,
  lineHeight: 1,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  color: '#fff',
  background: 'var(--blush-deep)',
  padding: '3px 6px 2px',
  borderRadius: 10
};
function GuidesNewTag({
  top = -8,
  right = -10
}) {
  if (new Date() > GUIDES_NEW_UNTIL) return null;
  return /*#__PURE__*/React.createElement("span", {
    "aria-label": "New",
    style: {
      ...PILL_TAG,
      position: 'absolute',
      top,
      right,
      pointerEvents: 'none',
      boxShadow: '0 0 0 2px var(--cream)'
    }
  }, "new");
}

// "Discontinued" pill after the hex code on the dupe finder's chosen-shade card
function DiscontinuedTag() {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      ...PILL_TAG,
      display: 'inline-block',
      marginLeft: 8,
      verticalAlign: '1px'
    }
  }, "Discontinued");
}

// ── Dialogs ───────────────────────────────────────────────────────────────────
// What every panel that covers the page shares (the detail view, My Favorites, a shared list, the
// share card): Escape closes it, Tab stays inside it, the page behind does not scroll, and focus goes
// in when it opens and back to where it was when it closes. Only the topmost one answers the keys.
// Returns the ref for the panel's own element.
const dialogs = {
  open: [],
  pageOverflow: ''
};
function useDialog(onClose) {
  const ref = React.useRef(null);
  const close = React.useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current,
      opener = document.activeElement,
      me = {};
    if (dialogs.open.push(me) === 1) {
      dialogs.pageOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    const stops = () => [...el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(n => n.getClientRects().length);
    (stops()[0] || el).focus({
      preventScroll: true
    });
    const onKey = e => {
      if (dialogs.open[dialogs.open.length - 1] !== me) return;
      if (e.key === 'Escape') return close.current();
      if (e.key !== 'Tab') return;
      const f = stops(),
        first = f[0],
        last = f[f.length - 1],
        at = document.activeElement;
      if (!first) return e.preventDefault();
      if (!el.contains(at) || (e.shiftKey ? at === first : at === last)) {
        e.preventDefault();
        (e.shiftKey && el.contains(at) ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      dialogs.open.splice(dialogs.open.indexOf(me), 1);
      if (!dialogs.open.length) document.body.style.overflow = dialogs.pageOverflow;
      if (opener && document.contains(opener)) opener.focus?.({
        preventScroll: true
      });
    };
  }, []);
  return ref;
}

// ── Back button ───────────────────────────────────────────────────────────────
// Changing tool adds a history entry, so Back returns to the previous tool instead of leaving
// the site (App, "Mirror what's on screen in the URL"). An open panel or sheet adds one too
// (useBackToClose), so Back closes it; closing it on screen takes that entry away again.
const backNav = {
  open: [],
  // open panels, innermost last
  leaving: 0,
  // panels closed on screen whose entries are still to be taken off
  skip: 0,
  // pops we caused ourselves by taking those entries off
  afterLeave: null,
  // a tool change that waits for those entries to go
  onTool: null,
  // App: Back or Forward landed on another tool
  syncUrl: null // App: write the current view to the address bar
};
window.addEventListener('popstate', e => {
  if (backNav.skip > 0) {
    // Panels can close a render apart (the detail view follows My Favorites); wait until the last entry is off
    if (--backNav.skip > 0 || backNav.leaving > 0) return;
    const then = backNav.afterLeave;
    backNav.afterLeave = null;
    if (then) then();else backNav.syncUrl?.();
    return;
  }
  const top = backNav.open.pop();
  if (!top) return backNav.onTool?.(e);
  top.popped = true;
  top.close();
  backNav.syncUrl?.();
});
function useBackToClose(onClose, enabled = true) {
  const close = React.useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!enabled) return;
    const entry = {
      close: () => close.current(),
      popped: false
    };
    backNav.open.push(entry);
    history.pushState(history.state, '');
    return () => {
      if (entry.popped) return;
      backNav.open.splice(backNav.open.indexOf(entry), 1);
      // Taken off after this render's effects, so a tool change made by the same click can wait its turn
      if (backNav.leaving++ === 0) queueMicrotask(() => {
        const n = backNav.leaving;
        backNav.leaving = 0;
        backNav.skip++;
        history.go(-n);
      });
    };
  }, [enabled]);
}
function copyTextFallback(text) {
  // Fallback for iframes / non-secure contexts where navigator.clipboard fails
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}
// Copies text, then calls done() if it worked
function copyText(text, done) {
  const fallback = () => {
    if (copyTextFallback(text)) done();
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(fallback);else fallback();
}

// ── Shared links ──────────────────────────────────────────────────────────────
// The URL mirrors what's on screen so it can be copied and sent:
//   ?color=a02523                 matches for a color (wheel, hex, list)
//   ?samples=b44c60a03f52.c0566a  Photo match: each sample's shades, its one color first (photoLink); never the photo
//   ?wheel=classic-red            a wheel color by name, whatever its hex is today (guides link here)
//   ?brand=chanel&dupe=99+pirate  dupes for a product
//   ?mode=dupe                    the dupe finder, nothing picked yet (older links; now /dupe-finder/)
//   ?item=brand|shade&item=…      a shared favorites list
// Brands never contain '|' (shades can), so items split on the first one.
// Tools with a page of their own: the same app, opened in that mode. The path
// follows the mode as tabs change. Titles match the pages build-pages.js writes.
const MODE_PAGES = {
  wheel: {
    path: '/color-wheel/',
    title: 'Lipstick Color Wheel: Browse over 24,000 Lipsticks by Shade'
  },
  photo: {
    path: '/photo-match/',
    title: 'Find a Lipstick Shade from a Picture: Lip Color Match'
  },
  dupe: {
    path: '/dupe-finder/',
    title: 'Lipstick Dupe Finder: Find Similar Shades at Any Price'
  },
  hex: {
    path: '/lipstick-color-chart/',
    title: 'Lipstick Color Chart: Find 24,000+ Lipsticks by Color'
  }
};
const HOME_TITLE = 'Lipstick Color Finder: 24,000+ Lipsticks, Glosses & Balms';
const PAGE_MODE = Object.keys(MODE_PAGES).find(m => window.location.pathname.startsWith(MODE_PAGES[m].path)) || null;

// Photo match samples as ?samples=: a '.' between samples, so an empty one keeps its place. Each is a run of hex
// codes, the sample's own color and then the other shades in its circle, since the results match all of them
const PHOTO_LINK_SHADES = 60; // far more than a circle gives (about 30 at most)
const photoLink = picks => picks.map(x => x ? x.shades.slice(0, PHOTO_LINK_SHADES).map(h => h.slice(1).toLowerCase()).join('') : '').join('.').replace(/\.+$/, '');
function parsePhotoLink(text) {
  const picks = NO_PICKS.map((_, i) => {
    const run = text.split('.')[i] || '';
    if (!/^([0-9a-f]{6})+$/i.test(run)) return null;
    const shades = run.toLowerCase().match(/.{6}/g).slice(0, PHOTO_LINK_SHADES).map(h => '#' + h);
    return {
      hex: shades[0],
      shades,
      saveId: null,
      name: ''
    };
  });
  return picks.some(Boolean) ? picks : null;
}
const linkStepOf = q => {
  const step = Number(q.get('step'));
  return Number.isInteger(step) && step >= -2 && step <= 2 ? step : 0;
};
function parseSharedLink(search) {
  const q = new URLSearchParams(search);
  const color = q.get('color'),
    brand = q.get('brand'),
    dupe = q.get('dupe');
  // The From Favorites tab: favorites live in this browser, so it is an address to come back to, not to share
  if (q.get('mode') === 'favorites') {
    const pick = q.get('pick') || '',
      i = pick.indexOf('|');
    return {
      type: 'favorites',
      pick: i > 0 ? {
        brand: pick.slice(0, i),
        shade: pick.slice(i + 1)
      } : null
    };
  }
  // show=2: only Sample 2's results
  const picks = parsePhotoLink(q.get('samples') || '');
  if (picks) return {
    type: 'photo',
    picks,
    show: picks[q.get('show') - 1] ? q.get('show') - 1 : 'all',
    step: linkStepOf(q)
  };
  // view=nearby (the shade pages' "Nearby shades"): the color chart opens on the color in its close-up, without results
  if (color && /^[0-9a-f]{6}$/i.test(color)) return {
    type: 'color',
    hex: '#' + color.toLowerCase(),
    nearby: q.get('view') === 'nearby'
  };
  const wheel = q.get('wheel');
  if (wheel) {
    // Wheel colors that were replaced keep working in old links
    const RENAMED = {
      'raspberry-sorbet': 'lilac-pink',
      'azalea': 'peachy-pink',
      'hot-magenta': 'hot-pink',
      'tea-rose': 'rose',
      'flamingo': 'bright-pink',
      'cerise': 'deep-rose',
      'ballet': 'pale-blush',
      'holly-berry': 'deep-rose',
      'carnelian': 'rosy-coral'
    };
    const slug = RENAMED[wheel.toLowerCase()] || wheel.toLowerCase();
    const c = LIPSTICK_DATA.find(c => c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug);
    // step=-2..2 opens on that step of the tone strip (the shade pages' lighter/deeper squares)
    if (c) return {
      type: 'color',
      hex: c.hex.toLowerCase(),
      step: linkStepOf(q)
    };
  }
  if (brand && dupe) return {
    type: 'dupe',
    brand,
    shade: dupe
  };
  if (q.get('mode') === 'dupe') return {
    type: 'dupe'
  };
  // Older links packed the list as ?list=brand|shade,brand|shade — best effort,
  // since a few names contain commas
  const items = q.getAll('item').length ? q.getAll('item') : (q.get('list') || '').split(',').filter(Boolean);
  const keys = items.map(it => {
    const i = it.indexOf('|');
    return i > 0 ? {
      brand: it.slice(0, i),
      shade: it.slice(i + 1)
    } : null;
  }).filter(Boolean);
  if (keys.length) return {
    type: 'list',
    keys
  };
  return null;
}
function findProduct(brand, shade) {
  const b = brand.toLowerCase(),
    s = shade.toLowerCase();
  return REAL_PRODUCTS.find(p => p.brand.toLowerCase() === b && p.shade.toLowerCase() === s) || null;
}
function sharedListUrl(wishlist) {
  const q = new URLSearchParams();
  wishlist.forEach(p => {
    if (!p.photo) q.append('item', `${p.brand}|${p.shade}`);
  }); // a photo color can't be looked up
  return `${window.location.origin}${window.location.pathname}?${q}`;
}

// ── Red label ─────────────────────────────────────────────────────────────────
// "bright orange-red", "deep blue-red"… for any color the red guide counts as a
// red (tone words as the guide uses them); null for everything else.
const RED_TONES = {
  blue: 'blue-red',
  true: 'true red',
  orange: 'orange-red'
};
// The label's tone lines rise with chroma. Vivid reds measure warmer in Lab than they look: at a
// steady seen hue (OKLab hue), Lab hue climbs about 0.07° per unit of chroma near the blue-red line
// and 0.1° near the orange-red one, so a red with no lean (#AA0612) measured past 34°. From the
// guide's 26° and 34° at chroma 45 (where it starts counting reds), so muted reds are named as in
// the guide. Which colors are red is still redKind's call; pinks don't drift, so pinkKind is as is.
function redTone(hex) {
  const [, a, b] = hexToLab(hex);
  const C = Math.hypot(a, b),
    h = Math.atan2(b, a) * 180 / Math.PI,
    over = Math.max(0, C - 45);
  return h < 26 + 0.07 * over ? 'blue' : h < 34 + 0.1 * over ? 'true' : 'orange';
}
function redLabel(hex) {
  const red = hex ? redKind(hex) : null;
  return red ? `${red.depth} ${RED_TONES[redTone(hex)]}` : null;
}
// "medium warm pink", "vivid pink"… for any color the pink guide counts as a pink
function pinkLabel(hex) {
  const pink = hex && !redKind(hex) ? pinkKind(hex) : null;
  return pink ? pink.depth === 'vivid' ? 'vivid pink' : `${pink.depth} ${pink.tone} pink` : null;
}
// The red or pink guide's name for a color, shown in small capitals under it
function shadeLabel(hex) {
  return redLabel(hex) || pinkLabel(hex);
}
const RED_LABEL_STYLE = {
  fontFamily: 'Hanken Grotesk',
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--blush-deep)'
};

// Words on a band of color `hex`: white or the dark brown, whichever contrasts
// more (WCAG contrast ratio). Deep shades get white; pinks, corals and nudes get brown.
function bandInk(hex) {
  const lum = h => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ESPRESSO = '#2A1A14',
    L = lum(hex);
  return 1.05 / (L + 0.05) >= (L + 0.05) / (lum(ESPRESSO) + 0.05) ? '#fff' : 'var(--espresso)';
}

// One saved shade — used by My Favorites and the shared-list panel.
// Photo on the left at full height; to its right, a band in the shade's own
// color carries "Brand · shade" (after the back of the "nine kinds" cards in the
// red guide), with everything else below it.
// Sizes, each with one job: title 18 for the brand, shade 15 for the shade name,
// body 13 for the product, micro 11 for facts and the red label.
// A color saved from a photo is kept in My Favorites with the lipsticks: { photo:true, brand:'photo:<id>', shade:<the visitor's name>, hex }.
// The id in brand keeps "brand|shade" unique (the key every list uses) whatever it is named.
// These give the lines a saved item shows; the visitor's own name is shown as typed.
const favBrand = p => p.photo ? 'From a photo' : brandName(p.brand);
const favShade = p => p.photo ? p.shade : titleCase(p.shade);
const SHADE_ITEM_TYPE = {
  micro: 11,
  body: 13,
  shade: 14,
  title: 16
};
function ShadeListItem({
  p,
  action,
  glow
}) {
  const TYPE = SHADE_ITEM_TYPE;
  const redName = shadeLabel(p.hex);
  const facts = [(p.finish || '').trim(), p.price_tier, p.hex.toUpperCase(), p.discontinued && 'Discontinued'].filter(Boolean);
  const ink = bandInk(p.hex);
  return /*#__PURE__*/React.createElement("li", {
    className: glow ? 'first-heart-glow' : undefined,
    style: {
      display: 'flex',
      alignItems: 'stretch',
      background: '#fff',
      borderRadius: 14,
      border: '1px solid var(--border)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: 112,
      minHeight: 112,
      flexShrink: 0,
      background: 'var(--cream-dark)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 8
    }
  }, p.photo ? /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      borderRadius: 8,
      background: p.hex
    }
  }) : /*#__PURE__*/React.createElement(ProductThumb, {
    product: p,
    width: "100%",
    height: "100%",
    fit: "contain",
    radius: 0,
    ring: false,
    tint: false
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: p.hex,
      color: ink,
      padding: '8px 14px 7px',
      fontFamily: 'Gloock',
      fontWeight: 400,
      lineHeight: 1.15,
      fontVariantNumeric: 'lining-nums' // shade names are often numbers ("999", "0 Ultra Light")
    }
  }, p.photo ? /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.title
    }
  }, p.shade) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Brand: "), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.title
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand))), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      margin: '0 7px',
      opacity: 0.75
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: srOnly
  }, "Shade: "), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.shade
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '9px 14px 10px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      fontFamily: 'Hanken Grotesk'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.body,
      lineHeight: 1.35,
      color: 'var(--text-body)'
    }
  }, p.photo ? 'From a photo' : /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      letterSpacing: '0.04em',
      marginTop: 5
    }
  }, facts.join(' · ')), redName && /*#__PURE__*/React.createElement("div", {
    style: {
      ...RED_LABEL_STYLE,
      fontSize: TYPE.micro,
      marginTop: 4
    }
  }, redName)), /*#__PURE__*/React.createElement("div", null, action))));
}

// ── Wishlist Panel ────────────────────────────────────────────────────────────
// `glowKey` ("brand|shade") is set the first time a visitor ever hearts a
// shade: the panel opens by itself, that row glows and a line says where the
// list lives.
function WishlistPanel({
  wishlist,
  onClose,
  onRemove,
  onClear,
  onFindSimilar,
  glowKey
}) {
  const [copied, setCopied] = useState(null);
  const [showShareImage, setShowShareImage] = useState(false);
  useBackToClose(onClose);
  const dialogRef = useDialog(onClose);

  // Format the list as plain text for export / clipboard / email
  function formatAsText() {
    if (wishlist.length === 0) return '';
    const lines = ['My Lipstick Shortlist', '─'.repeat(40), ''];
    wishlist.forEach((p, i) => {
      if (p.photo) {
        lines.push(`${i + 1}. ${p.shade}`, '   From a photo', `   Color: ${p.hex.toUpperCase()}`, '');
        return;
      }
      lines.push(`${i + 1}. ${brandName(p.brand)}`);
      lines.push(`   ${titleCase(p.product)}`);
      lines.push(`   Shade: ${titleCase(p.shade)}`);
      lines.push(`   Finish: ${p.finish}`);
      lines.push(`   Color: ${p.hex.toUpperCase()}`);
      lines.push('');
    });
    lines.push(`Saved from Lipstick Color Finder · ${new Date().toLocaleDateString()}`);
    return lines.join('\n');
  }
  function copyToClipboard() {
    window.gtag?.('event', 'share_wishlist', {
      method: 'copy_text'
    });
    const text = formatAsText();
    const done = () => {
      setCopied('text');
      setTimeout(() => setCopied(null), 2000);
    };
    copyText(text, done);
  }
  function downloadTxt() {
    window.gtag?.('event', 'share_wishlist', {
      method: 'download_txt'
    });
    const blob = new Blob([formatAsText()], {
      type: 'text/plain'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-lipstick-list-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setCopied('download');
    setTimeout(() => setCopied(null), 2000);
  }
  function copyShareLink() {
    window.gtag?.('event', 'share_wishlist', {
      method: 'copy_link'
    });
    const url = sharedListUrl(wishlist);
    const done = () => {
      setCopied('link');
      setTimeout(() => setCopied(null), 2000);
    };
    copyText(url, done);
  }
  const exportActions = [{
    id: 'text',
    label: 'Copy as text',
    icon: '📋',
    onClick: copyToClipboard,
    done: copied === 'text' ? 'Copied!' : null
  }, {
    id: 'download',
    label: 'Download .txt',
    icon: '⬇',
    onClick: downloadTxt,
    done: copied === 'download' ? 'Downloaded!' : null
  }, {
    id: 'link',
    label: 'Copy link',
    icon: '🔗',
    onClick: copyShareLink,
    done: copied === 'link' ? 'Copied!' : null
  }, {
    id: 'image',
    label: 'Share as image',
    icon: '📸',
    onClick: () => {
      window.gtag?.('event', 'share_wishlist', {
        method: 'share_image'
      });
      setShowShareImage(true);
    },
    done: null
  }];

  // In <body>, like MatchDetail, so the panel can open over a result's detail view (the first heart does that)
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: 'fixed',
      inset: 0,
      background: 'rgba(42,26,20,0.35)',
      zIndex: 200,
      backdropFilter: 'blur(2px)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "My Favorites",
    style: {
      position: 'fixed',
      top: 0,
      right: 0,
      bottom: 0,
      width: 'min(480px, 100%)',
      background: 'var(--cream)',
      zIndex: 201,
      boxShadow: '-8px 0 32px rgba(42,26,20,0.18)',
      display: 'flex',
      flexDirection: 'column',
      animation: 'slideInRight 0.3s ease-out'
    }
  }, /*#__PURE__*/React.createElement("style", null, `
          @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
          @keyframes firstHeartGlow {
            0%, 100% { box-shadow: 0 0 0 2px var(--blush), 0 0 0 0 var(--blush); }
            50%      { box-shadow: 0 0 0 2px var(--blush), 0 0 22px 4px var(--blush); }
          }
          .first-heart-glow { border-color: var(--blush) !important; animation: firstHeartGlow 1.3s ease-in-out 0.3s 3 both; }
          @media (prefers-reduced-motion: reduce) {
            .first-heart-glow { animation: none; box-shadow: 0 0 0 2px var(--blush); }
          }
        `), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '24px 32px 20px',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--blush)',
      fontSize: 22
    }
  }, HEART), /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 23,
      color: 'var(--espresso)'
    }
  }, "My Favorites"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.06em'
    }
  }, `${wishlist.length} ${wishlist.length === 1 ? 'shade' : 'shades'} saved`), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    "aria-label": "Close My Favorites",
    style: {
      marginLeft: 'auto',
      width: 32,
      height: 32,
      borderRadius: '50%',
      border: '1px solid var(--border)',
      background: '#fff',
      cursor: 'pointer',
      color: 'var(--text-muted)',
      fontSize: 14
    }
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: '20px 32px'
    }
  }, wishlist.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      padding: '60px 20px',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 48,
      color: 'var(--border)',
      marginBottom: 16
    }
  }, "\u2661"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 15,
      lineHeight: 1.5
    }
  }, "Tap the heart on any product to save it here"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      marginTop: 12,
      color: 'var(--text-muted)'
    }
  }, "Your list stays here on your device \u2014 even after you close the page.")) : /*#__PURE__*/React.createElement("ul", {
    style: {
      listStyle: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, glowKey && /*#__PURE__*/React.createElement("li", {
    role: "status",
    style: {
      fontSize: 15,
      lineHeight: 1.5,
      color: 'var(--espresso)',
      marginBottom: 6
    }
  }, "Saved. Every shade you heart is kept here \u2014 open it any time from My Favorites at the top."), wishlist.map((p, i) => /*#__PURE__*/React.createElement(ShadeListItem, {
    key: i,
    p: p,
    glow: glowKey === `${p.brand}|${p.shade}`,
    action: /*#__PURE__*/React.createElement("button", {
      onClick: () => onRemove(p),
      title: "Remove from My Favorites",
      "aria-label": `Remove ${p.photo ? p.shade : `${p.brand} ${p.shade}`} from My Favorites`,
      style: heartBtnStyle(true)
    }, HEART)
  })), /*#__PURE__*/React.createElement("li", {
    style: {
      textAlign: 'center',
      padding: '10px 0 4px'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onFindSimilar,
    style: {
      border: 'none',
      background: 'none',
      padding: '6px 4px',
      cursor: 'pointer',
      color: 'var(--blush-deep)',
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500,
      textDecoration: 'underline',
      textUnderlineOffset: 3
    }
  }, `Find shades similar to ${wishlist.length === 1 ? 'this one' : 'these'} →`)))), wishlist.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      padding: '20px 32px 24px',
      background: '#fff'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      marginBottom: 12,
      fontFamily: 'Hanken Grotesk'
    }
  }, "Take it with you"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8
    }
  }, exportActions.map(a => /*#__PURE__*/React.createElement("button", {
    key: a.id,
    onClick: a.onClick,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '12px 14px',
      borderRadius: 12,
      border: '1.5px solid var(--border)',
      background: 'var(--cream)',
      color: 'var(--espresso)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500,
      textAlign: 'left',
      transition: 'all 0.15s'
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--blush)';
      e.currentTarget.style.color = 'var(--blush-deep)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
      e.currentTarget.style.color = 'var(--espresso)';
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16
    }
  }, a.icon), /*#__PURE__*/React.createElement("span", null, a.done || a.label)))), /*#__PURE__*/React.createElement("button", {
    onClick: onClear,
    style: {
      marginTop: 12,
      width: '100%',
      padding: '10px',
      border: '1px solid var(--border)',
      background: 'transparent',
      color: 'var(--text-muted)',
      cursor: 'pointer',
      fontSize: 11,
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      borderRadius: 10
    }
  }, "Clear list"))), showShareImage && /*#__PURE__*/React.createElement(ShareImageModal, {
    wishlist: wishlist,
    onClose: () => setShowShareImage(false)
  })), document.body);
}

// ── Shared List Panel ─────────────────────────────────────────────────────────
// Someone else's favorites, opened from a ?item=… link. Kept apart from the
// viewer's own list; they can save shades one by one or all at once.
function SharedListPanel({
  items,
  missing,
  loading,
  wishlist,
  toggleWishlist,
  onSaveAll,
  onClose
}) {
  const key = p => `${p.brand}|${p.shade}`;
  const saved = new Set(wishlist.map(key));
  const unsaved = (items || []).filter(p => !saved.has(key(p)));
  const dialogRef = useDialog(onClose);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: 'fixed',
      inset: 0,
      background: 'rgba(42,26,20,0.35)',
      zIndex: 200,
      backdropFilter: 'blur(2px)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Shared list",
    style: {
      position: 'fixed',
      top: 0,
      right: 0,
      bottom: 0,
      width: 'min(480px, 100%)',
      background: 'var(--cream)',
      zIndex: 201,
      boxShadow: '-8px 0 32px rgba(42,26,20,0.18)',
      display: 'flex',
      flexDirection: 'column',
      animation: 'slideInRight 0.3s ease-out'
    }
  }, /*#__PURE__*/React.createElement("style", null, `@keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }`), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '24px 32px 20px',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 23,
      color: 'var(--espresso)'
    }
  }, "Shared list"), items && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.06em'
    }
  }, items.length, " ", items.length === 1 ? 'shade' : 'shades'), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    "aria-label": "Close shared list",
    style: {
      marginLeft: 'auto',
      width: 32,
      height: 32,
      borderRadius: '50%',
      border: '1px solid var(--border)',
      background: '#fff',
      cursor: 'pointer',
      color: 'var(--text-muted)',
      fontSize: 14
    }
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: '20px 32px'
    }
  }, loading ? /*#__PURE__*/React.createElement(CatalogueLoading, null) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 14,
      lineHeight: 1.5,
      color: 'var(--text-muted)',
      marginBottom: 14
    }
  }, "Someone shared these shades with you. Tap a heart to save one to your favorites."), /*#__PURE__*/React.createElement("ul", {
    style: {
      listStyle: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, items.map(p => {
    const isSaved = saved.has(key(p));
    return /*#__PURE__*/React.createElement(ShadeListItem, {
      key: key(p),
      p: p,
      action: /*#__PURE__*/React.createElement("button", {
        onClick: () => toggleWishlist(p),
        title: isSaved ? 'Remove from favorites' : 'Save to favorites',
        "aria-pressed": isSaved,
        "aria-label": `${isSaved ? 'Remove' : 'Save'} ${p.brand} ${p.shade} ${isSaved ? 'from' : 'to'} My Favorites`,
        style: heartBtnStyle(isSaved)
      }, isSaved ? HEART : '♡')
    });
  })), missing > 0 && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      marginTop: 14,
      fontFamily: 'Hanken Grotesk'
    }
  }, missing, " ", missing === 1 ? 'shade is' : 'shades are', " no longer in the catalogue."))), !loading && items.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      padding: '20px 32px 24px',
      background: '#fff'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onSaveAll,
    disabled: !unsaved.length,
    style: {
      width: '100%',
      padding: '12px 14px',
      borderRadius: 12,
      border: '1.5px solid var(--blush-deep)',
      background: unsaved.length ? 'var(--blush-deep)' : 'transparent',
      color: unsaved.length ? '#fff' : 'var(--blush-deep)',
      cursor: unsaved.length ? 'pointer' : 'default',
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500
    }
  }, unsaved.length ? `${HEART} Save ${unsaved.length === items.length ? 'all' : unsaved.length} to my favorites` : `${HEART} All saved to your favorites`))));
}

// ── Comparison Tray ────────────────────────────────────────────────────────────
const TRAY_TYPE = {
  micro: 11,
  body: 13,
  title: 16
};
function ComparisonTray({
  pinnedItems,
  onRemove,
  onClear
}) {
  const TYPE = TRAY_TYPE;
  const [expanded, setExpanded] = useState(false);
  const isVisible = pinnedItems.length > 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "comparison-tray",
    style: {
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 100,
      transform: isVisible ? 'translateY(0)' : 'translateY(100%)',
      // Hidden once it has slid away, so its buttons can't be tabbed to while it is off-screen
      visibility: isVisible ? 'visible' : 'hidden',
      transition: 'transform 0.35s cubic-bezier(0.34,1.26,0.64,1)' + (isVisible ? '' : ', visibility 0s linear 0.35s'),
      pointerEvents: isVisible ? 'all' : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '8px 0 0',
      background: 'linear-gradient(to bottom, transparent, rgba(42,26,20,0.04))'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 4,
      borderRadius: 2,
      background: 'var(--border)',
      cursor: 'pointer'
    },
    onClick: () => setExpanded(e => !e)
  })), /*#__PURE__*/React.createElement("div", {
    className: "compare-tray-body",
    style: {
      background: '#fff',
      borderTop: '1.5px solid var(--border)',
      boxShadow: '0 -4px 24px rgba(42,26,20,0.12)',
      padding: expanded ? '20px 40px 24px' : '12px 40px 14px',
      transition: 'padding 0.25s ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: expanded ? 20 : 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.title,
      fontWeight: 400,
      color: 'var(--espresso)',
      whiteSpace: 'nowrap'
    }
  }, `Comparing ${pinnedItems.length} shade${pinnedItems.length !== 1 ? 's' : ''}`), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      letterSpacing: '0.05em',
      whiteSpace: 'nowrap'
    }
  }, "\xB7 up to ", MAX_COMPARE), /*#__PURE__*/React.createElement("div", {
    style: {
      marginLeft: 'auto',
      display: 'flex',
      gap: 10,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setExpanded(e => !e),
    "aria-expanded": expanded,
    style: {
      fontSize: TYPE.micro,
      padding: '4px 12px',
      borderRadius: 20,
      border: '1px solid var(--border)',
      background: 'transparent',
      color: 'var(--text-muted)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      whiteSpace: 'nowrap'
    }
  }, expanded ? 'Collapse' : 'Expand'), /*#__PURE__*/React.createElement("button", {
    onClick: onClear,
    style: {
      fontSize: TYPE.micro,
      padding: '4px 12px',
      borderRadius: 20,
      border: '1px solid var(--blush-deep)',
      background: 'transparent',
      color: 'var(--blush-deep)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      whiteSpace: 'nowrap'
    }
  }, "Clear all"))), (() => {
    const sortedPins = [...pinnedItems].sort((a, b) => a.distance - b.distance);
    const box = expanded ? 80 : 52;
    return /*#__PURE__*/React.createElement("div", {
      className: "compare-row",
      style: {
        display: 'flex',
        gap: expanded ? 20 : 14,
        alignItems: 'flex-start',
        overflowX: 'auto',
        padding: '6px 6px 2px 0'
      }
    }, sortedPins.map(p => /*#__PURE__*/React.createElement("button", {
      key: `${p.brand}|${p.shade}`,
      type: "button",
      onClick: () => onRemove(p),
      "aria-label": `Remove ${p.brand} ${p.shade} from comparison`,
      title: "Remove from comparison",
      style: {
        flex: 'none',
        width: expanded ? 96 : 76,
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: expanded ? 8 : 6,
        fontFamily: 'Hanken Grotesk',
        textAlign: 'center',
        animation: 'fadeUp 0.2s ease'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'relative',
        display: 'block',
        width: box,
        height: box
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'block',
        width: '100%',
        height: '100%',
        borderRadius: expanded ? 16 : 12,
        background: p.hex,
        boxShadow: `0 4px 16px ${p.hex}80, inset 0 -2px 4px rgba(0,0,0,0.12)`,
        border: '2.5px solid #fff',
        outline: '1.5px solid var(--border)'
      }
    }), /*#__PURE__*/React.createElement("span", {
      "aria-hidden": "true",
      style: {
        position: 'absolute',
        top: -6,
        right: -6,
        width: 20,
        height: 20,
        borderRadius: '50%',
        background: 'var(--espresso)',
        color: '#FAF6F1',
        boxShadow: '0 0 0 2px #fff',
        fontSize: TYPE.body,
        lineHeight: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }
    }, "\xD7")), expanded && /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'block',
        width: box,
        height: 64,
        borderRadius: 10,
        overflow: 'hidden',
        background: 'var(--cream-dark)'
      }
    }, /*#__PURE__*/React.createElement(ProductThumb, {
      product: p,
      width: "100%",
      height: "100%",
      fit: "contain",
      radius: 0,
      ring: false,
      tint: false
    })), /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        width: '100%'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: TYPE.body,
        color: 'var(--espresso)',
        lineHeight: 1.25,
        display: '-webkit-box',
        WebkitLineClamp: expanded ? 2 : 1,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        overflowWrap: 'anywhere'
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: TYPE.micro,
        color: 'var(--text-muted)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand))), expanded && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: TYPE.micro,
        color: 'var(--blush-deep)',
        fontWeight: 600
      }
    }, matchTier(p.distance))))), Array.from({
      length: Math.max(0, MAX_COMPARE - pinnedItems.length)
    }).map((_, i) => /*#__PURE__*/React.createElement("div", {
      key: `empty-${i}`,
      className: "compare-empty",
      style: {
        width: box,
        height: box,
        margin: expanded ? '0 8px' : '0 12px',
        borderRadius: expanded ? 16 : 12,
        border: '2px dashed var(--border)',
        background: 'transparent',
        flexShrink: 0,
        opacity: 0.4
      }
    })));
  })()));
}

// ── List Picker ─────────────────────────────────────────────────────────
// Grid of saved-shade tiles; clicking one uses its color as the seed. Kept
// compact so the selected shade's card fits below.
function ListPicker({
  wishlist,
  selectedKey,
  onPick
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      maxWidth: 440,
      padding: '4px 0 8px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 24,
      color: 'var(--espresso)',
      lineHeight: 1.2,
      textWrap: 'balance',
      marginBottom: 16
    }
  }, "Pick a saved shade to find similar ones"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.1em',
      textTransform: 'uppercase'
    }
  }, "Saved shades"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: 22,
      marginTop: 2
    }
  }, wishlist.map((p, i) => {
    const key = `${p.brand}|${p.shade}`;
    const isSel = key === selectedKey;
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      className: "popular-pick",
      onClick: () => onPick(p),
      "aria-pressed": isSel,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        padding: '10px 0',
        background: 'transparent',
        border: 'none',
        borderBottom: `1px solid ${isSel ? 'var(--espresso)' : 'var(--border)'}`,
        cursor: 'pointer',
        textAlign: 'left'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 10,
        height: 26,
        borderRadius: 2,
        background: p.hex,
        flexShrink: 0
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "popular-pick-shade",
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 15,
        color: 'var(--espresso)',
        lineHeight: 1.3,
        overflowWrap: 'anywhere',
        ...(isSel ? {
          textDecoration: 'underline',
          textUnderlineOffset: 3
        } : {})
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, favShade(p))), /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 12,
        color: 'var(--text-muted)',
        lineHeight: 1.3
      }
    }, p.photo ? favBrand(p) : /*#__PURE__*/React.createElement(NoTr, null, favBrand(p)))));
  })));
}

// ── Photo Picker ───────────────────────────────────────────────────────────
// Upload an image, click anywhere on it to sample a color (trimmed median over an
// adjustable radius). onSample gets that color and the shades inside the circle.
// The photo canvas is read as Display P3 so iPhone photos keep their full
// gamut, but hexes (and hexToLab) are sRGB — convert before matching, or
// every sampled color reads as less saturated than it really is.
// Takes 0–255 P3 channels; returns clamped 0–255 sRGB integers.
function p3ToSrgb([r, g, b]) {
  const lin = v => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const enc = v => {
    v = Math.min(1, Math.max(0, v));
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  };
  const lr = lin(r),
    lg = lin(g),
    lb = lin(b);
  return [enc(1.2249401 * lr - 0.2249404 * lg), enc(-0.0420569 * lr + 1.0420571 * lg), enc(-0.0196376 * lr - 0.0786361 * lg + 1.0982735 * lb)];
}

// Zoom stops where one photo pixel is about two screen pixels wide: past that a few blurry
// pixels look big enough to sample. side: the canvas's longest side; box: the frame's width.
const PHOTO_ZOOMS = [1, 2, 3, 4, 6, 8];
const photoMaxZoom = (side, box) => PHOTO_ZOOMS.filter(z => z === 1 || z <= 2 * side / box).pop();
// The slider's sizes are in pixels of a photo 1200 on its longest side; a larger copy scales them up,
// so a size covers the same part of the photo
const sampleRadius = (radius, side) => radius * Math.max(1, side / 1200);
const middle = v => {
  v = [...v].sort((p, q) => p - q);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
// The middle color of some pixels ([L, a, b, ...]). A plain average blends in shine, lip-line shadows, and skin at
// the edges. Instead: drop the lightest and darkest 15% (highlights / creases), and take the per-channel median.
function middleLab(pixels) {
  const sorted = [...pixels].sort((p, q) => p[0] - q[0]);
  const trim = Math.floor(sorted.length * 0.15);
  const kept = sorted.slice(trim, sorted.length - trim);
  return [0, 1, 2].map(ch => middle(kept.map(l => l[ch])));
}
// The shades inside a sample's circle, as hexes: the circle's own middle color, then the middle color of
// each small patch of it (SIZE, on the slider's scale), so a small circle drawn anywhere inside a big one is close to one of the big one's shades. Patches go from
// the center out, and one closer than SAME to a shade already there adds nothing. Light and shadow change how light
// a lipstick looks much more than its hue, so a patch may be up to LIGHT lighter or darker than the circle's middle
// color but only TINT from it in hue and vividness: past that it's shine, a crease or teeth.
// pixels: [L, a, b, dx, dy], dx and dy from the circle's center; r, patch: radii in the same pixels; mid: middleLab(pixels)
const PATCH = {
  SIZE: 4,
  SAME: 1,
  LIGHT: 10,
  TINT: 3
};
function patchShades(pixels, r, patch, mid) {
  const step = patch * 0.75,
    reach = Math.max(0, r - patch),
    n = Math.floor(reach / step),
    centers = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const far = Math.hypot(i, j) * step;
    if (far <= reach) centers.push([i * step, j * step, far]);
  }
  centers.sort((p, q) => p[2] - q[2]);
  const shades = [mid];
  centers.forEach(([cx, cy]) => {
    const inside = pixels.filter(p => (p[3] - cx) ** 2 + (p[4] - cy) ** 2 <= patch * patch);
    if (!inside.length) return;
    const lab = middleLab(inside);
    if (Math.abs(lab[0] - mid[0]) > PATCH.LIGHT || deltaE([mid[0], lab[1], lab[2]], mid) > PATCH.TINT) return;
    if (shades.every(x => deltaE(x, lab) >= PATCH.SAME)) shades.push(lab);
  });
  return shades.map(lab => labToHex(...lab));
}

// Where on the lips to sample: shown under the upload box, and again from "Where to tap" beside the photo
function WhereToTap() {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      borderRadius: 14,
      overflow: 'hidden',
      border: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "28 92 310 214",
    role: "img",
    "aria-label": "Lips partly in shadow. Three samples sit on the well-lit part, one on the top lip and two on the bottom. The shadow looks darker and the shine looks lighter.",
    style: {
      display: 'block',
      width: '100%',
      height: 'auto'
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "tap-skin",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#EBC3AC"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#C98F77"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "tap-up",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#9A3449"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#6E1F31"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "tap-low",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#9C364B"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.42",
    stopColor: "#BC4D62"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#8E2E42"
  }))), /*#__PURE__*/React.createElement("rect", {
    width: "366",
    height: "366",
    fill: "url(#tap-skin)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M118 0 C120 46 146 62 183 62 C220 62 246 46 248 0 Z",
    fill: "#D9A48B"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M140 40 C150 34 162 40 166 50 C156 54 146 50 140 40 Z M226 40 C216 34 204 40 200 50 C210 54 220 50 226 40 Z",
    fill: "#9A5F4C"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M172 70 C170 100 168 118 162 136 L204 136 C198 118 196 100 194 70 Z",
    fill: "#CF977F",
    opacity: "0.6"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "183",
    cy: "280",
    rx: "84",
    ry: "16",
    fill: "#B67A63",
    opacity: "0.6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M54 192 C98 164 138 136 163 138 C174 139 178 147 183 147 C188 147 192 139 203 138 C228 136 268 164 312 192 C262 188 216 195 183 196 C150 195 104 188 54 192 Z",
    fill: "url(#tap-up)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M54 192 C104 190 150 200 183 200 C216 200 262 190 312 192 C280 244 232 268 183 268 C134 268 86 244 54 192 Z",
    fill: "url(#tap-low)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M54 192 C104 188 150 197 183 198 C216 197 262 188 312 192 C262 192 216 203 183 203 C150 203 104 192 54 192 Z",
    fill: "#3F0F1B"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M128 236 C146 246 168 249 190 246 C174 258 142 254 128 236 Z",
    fill: "#F6C9CF",
    opacity: "0.95"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M262 0 L366 0 L366 366 L186 366 Z",
    fill: "#2A0F10",
    opacity: "0.58"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "258.0",
    y1: "203.0",
    x2: "258",
    y2: "124",
    stroke: "#fff",
    strokeWidth: "3.5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "258.0",
    y1: "203.0",
    x2: "258",
    y2: "124",
    stroke: "#2A1A14",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "258",
    cy: "212",
    r: "9",
    fill: "none",
    stroke: "#2A1A14",
    strokeWidth: "5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "258",
    cy: "212",
    r: "9",
    fill: "none",
    stroke: "#fff",
    strokeWidth: "3"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "190",
    y: "100",
    width: "138",
    height: "24",
    rx: "6",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("text", {
    x: "259.0",
    y: "116.5",
    textAnchor: "middle",
    fontFamily: "Hanken Grotesk, sans-serif",
    fontSize: "12.5",
    fontWeight: "600",
    fill: "#2A1A14"
  }, "Shadow: looks darker"), /*#__PURE__*/React.createElement("path", {
    d: "M254 208 L262 216 M262 208 L254 216",
    stroke: "#fff",
    strokeWidth: "2.5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "38",
    y: "274",
    width: "118",
    height: "24",
    rx: "6",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("text", {
    x: "97.0",
    y: "290.5",
    textAnchor: "middle",
    fontFamily: "Hanken Grotesk, sans-serif",
    fontSize: "12.5",
    fontWeight: "600",
    fill: "#2A1A14"
  }, "Well lit: tap here"), /*#__PURE__*/React.createElement("line", {
    x1: "160",
    y1: "250",
    x2: "208",
    y2: "274",
    stroke: "#fff",
    strokeWidth: "3.5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "160",
    y1: "250",
    x2: "208",
    y2: "274",
    stroke: "#2A1A14",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "152",
    cy: "246",
    r: "9",
    fill: "none",
    stroke: "#2A1A14",
    strokeWidth: "5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "152",
    cy: "246",
    r: "9",
    fill: "none",
    stroke: "#fff",
    strokeWidth: "3"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "196",
    y: "274",
    width: "132",
    height: "24",
    rx: "6",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("text", {
    x: "262.0",
    y: "290.5",
    textAnchor: "middle",
    fontFamily: "Hanken Grotesk, sans-serif",
    fontSize: "12.5",
    fontWeight: "600",
    fill: "#2A1A14"
  }, "Shine: looks lighter"), /*#__PURE__*/React.createElement("path", {
    d: "M148 242 L156 250 M156 242 L148 250",
    stroke: "#fff",
    strokeWidth: "2.5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "108",
    y1: "230",
    x2: "108",
    y2: "274",
    stroke: "#fff",
    strokeWidth: "3.5"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "108",
    y1: "230",
    x2: "108",
    y2: "274",
    stroke: "#2A1A14",
    strokeWidth: "1.5"
  }), [[108, 213, 15], [153, 169, 19], [181, 220, 15]].map(([x, y, r], i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, /*#__PURE__*/React.createElement("circle", {
    cx: x,
    cy: y,
    r: r,
    fill: "none",
    stroke: "#2A1A14",
    strokeWidth: "5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: x,
    cy: y,
    r: r,
    fill: "none",
    stroke: "#fff",
    strokeWidth: "3"
  }), /*#__PURE__*/React.createElement("text", {
    x: x,
    y: y + 5,
    textAnchor: "middle",
    fontFamily: "Hanken Grotesk, sans-serif",
    fontSize: "15",
    fontWeight: "700",
    fill: "#fff"
  }, i + 1))))), /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      lineHeight: 1.45,
      color: 'var(--espresso-mid)'
    }
  }, "Take up to 3 samples from well-lit parts of the lips. If you want the darker shade, tap the shadow."));
}
function WhereToTapDialog({
  onClose
}) {
  const dialogRef = useDialog(onClose);
  useBackToClose(onClose);
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    className: "chart-photo-dialog",
    onClick: e => {
      if (e.target === e.currentTarget) onClose();
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    className: "chart-photo-panel",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "where-to-tap-title",
    style: {
      maxWidth: 440
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h2", {
    id: "where-to-tap-title",
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 22,
      color: 'var(--espresso)'
    }
  }, "Where to tap"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "Close",
    style: {
      flex: 'none',
      width: 44,
      height: 44,
      borderRadius: '50%',
      border: 'none',
      background: 'var(--cream-dark)',
      color: 'var(--espresso)',
      fontSize: 20,
      cursor: 'pointer'
    }
  }, "\xD7")), /*#__PURE__*/React.createElement(WhereToTap, null))), document.body);
}

// samples: the colors picked so far, one entry per sample ({ hex, saved }, or null while it's empty). With more
// than one entry there is a slot for each under the photo; active is the one a tap on the photo fills or moves.
// onSeeResults: on phones, shows a button to the results (matchCount of them) once a color is picked
// initialSrc: a photo already chosen on the color chart; onPhoto: told which photo is open (null when there is none);
// panel: set by the color chart's card, which has its own layout (one sample, the photo edge to edge): { onUse, onPhotoMatch, onClose }
function PhotoPicker({
  samples,
  active = 0,
  onActive,
  onSample,
  onClear,
  onSave,
  onName,
  matchCount,
  onSeeResults,
  initialSrc = null,
  onPhoto,
  panel
}) {
  const slots = samples.length > 1;
  const sampledHex = samples[active]?.hex;
  const [src, setSrc] = React.useState(initialSrc);
  useEffect(() => {
    onPhoto?.(src);
  }, [src]);
  // Each sample's spot: {x,y} in image pixel space, {left,top} in percent of the frame, and the size it was taken at
  const [points, setPoints] = React.useState([]);
  // The sample just taken stays the one the slider resizes and the zoom follows once the next empty slot is chosen
  const [last, setLast] = React.useState(0);
  const [saving, setSaving] = React.useState(null); // the sample whose heart was just tapped, to name it
  const current = points[active] ? active : last;
  const point = points[current];
  const naming = samples[saving]?.saved ? saving : samples[active]?.saved ? active : null;
  const [help, setHelp] = React.useState(false);
  const [newRadius, setRadius] = React.useState(() => window.innerWidth <= 900 ? 4 : 8); // 8 looks too big on a phone
  const radius = point?.radius ?? newRadius;
  const setPoint = (i, p) => setPoints(prev => {
    const next = [...prev];
    next[i] = p;
    return next;
  });
  const canvasRef = React.useRef(null);
  const imgRef = React.useRef(null);
  const fileInputRef = React.useRef(null);
  const containerRef = React.useRef(null);
  // The canvas's size and how far this photo can zoom, set when it loads
  const [photo, setPhoto] = React.useState({
    w: 1,
    h: 1,
    max: 1
  });
  // z: zoom; x, y: the frame's offset of the zoomed photo, in percent of the frame
  const [view, setView] = React.useState({
    z: 1,
    x: 0,
    y: 0
  });
  const pan = React.useRef(null);
  const panned = React.useRef(false); // the last press moved the photo, so its click isn't a pick
  const followPoint = React.useRef(false); // zoom around the picked spot until the photo is dragged
  const side = Math.max(photo.w, photo.h);

  // Keeps the photo's edges at or past the frame's; a side that doesn't fill the frame stays centered
  function clampView({
    z,
    x,
    y
  }) {
    const axis = (v, len) => {
      const size = len / side * 100,
        start = (100 - size) / 2;
      if (size * z <= 100) return 50 - 50 * z;
      return Math.min(-start * z, Math.max(100 - (start + size) * z, v));
    };
    return {
      z,
      x: axis(x, photo.w),
      y: axis(y, photo.h)
    };
  }
  function zoomBy(step) {
    setView(v => {
      const stops = PHOTO_ZOOMS.filter(s => s <= photo.max);
      const z = stops[Math.max(0, Math.min(stops.length - 1, stops.indexOf(v.z) + step))];
      const onPoint = followPoint.current && point;
      const fx = onPoint ? point.left : (50 - v.x) / v.z,
        fy = onPoint ? point.top : (50 - v.y) / v.z;
      return clampView({
        z,
        x: 50 - fx * z,
        y: 50 - fy * z
      });
    });
  }
  function onPanStart(e) {
    if (!e.isPrimary) {
      pan.current = null;
      panned.current = true;
      return;
    }
    panned.current = false;
    if (view.z === 1 || e.button !== 0) return;
    pan.current = {
      id: e.pointerId,
      px: e.clientX,
      py: e.clientY,
      x: view.x,
      y: view.y,
      box: containerRef.current.clientWidth
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPanMove(e) {
    const p = pan.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.px,
      dy = e.clientY - p.py;
    if (!panned.current && Math.hypot(dx, dy) < 6) return; // still a tap
    panned.current = true;
    followPoint.current = false;
    setView(v => clampView({
      z: v.z,
      x: p.x + dx / p.box * 100,
      y: p.y + dy / p.box * 100
    }));
  }
  function onPanEnd() {
    pan.current = null;
  }
  function clearSamples() {
    setPoints([]);
    setLast(0);
    setSaving(null);
    onClear();
  }
  function startOver() {
    clearSamples();
    resetView();
  }
  function resetView() {
    setView({
      z: 1,
      x: 0,
      y: 0
    });
    followPoint.current = false;
  }
  const [dragOver, setDragOver] = React.useState(false);
  // Shown in the drop zone when a file is not a picture, or is one this browser cannot open (HEIC outside Safari)
  const [error, setError] = React.useState(false);

  // The color chart's card: the picker was opened from Lips, so the photo goes on to Photo match
  const forLips = React.useRef(false);
  function handleFile(file, lips = false) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.gtag?.('event', 'photo_upload_error', {
        reason: 'not_image'
      });
      return setError(true);
    }
    window.gtag?.('event', 'photo_uploaded');
    const reader = new FileReader();
    reader.onload = e => {
      // Opened once before it's used, so a picture this browser can't read leaves the photo and samples already there
      const img = new Image();
      img.onload = () => {
        if (lips) return panel.onPhotoMatch(img.src);
        setError(false);
        setSrc(img.src);
        startOver();
      };
      img.onerror = () => {
        window.gtag?.('event', 'photo_upload_error', {
          reason: 'cannot_open'
        });
        setError(true);
      };
      img.src = e.target.result;
    };
    reader.onerror = () => setError(true);
    reader.readAsDataURL(file);
  }
  function onImgError() {
    window.gtag?.('event', 'photo_upload_error', {
      reason: 'cannot_open'
    });
    setSrc(null);
    startOver();
    setError(true);
  }
  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  }

  // willReadFrequently has to be there the first time the canvas is used: without it Safari keeps the canvas on
  // the graphics chip, where reading it back sometimes gives an empty picture (a black sample)
  const photoContext = () => canvasRef.current.getContext('2d', {
    colorSpace: 'display-p3',
    willReadFrequently: true
  });
  const drawPhoto = () => photoContext().drawImage(imgRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);

  // False when there is no color to read there
  function sampleAt(i, px, py, radius) {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const ctx = photoContext();
    const r = Math.max(1, Math.round(sampleRadius(radius, Math.max(canvas.width, canvas.height))));
    const x0 = Math.max(0, Math.floor(px - r));
    const y0 = Math.max(0, Math.floor(py - r));
    const w = Math.min(canvas.width - x0, r * 2);
    const h = Math.min(canvas.height - y0, r * 2);
    if (w <= 0 || h <= 0) return false;
    const read = () => ctx.getImageData(x0, y0, w, h).data;
    const empty = d => {
      for (let k = 3; k < d.length; k += 4) if (d[k]) return false;
      return true;
    };
    let data = read();
    if (empty(data)) {
      drawPhoto();
      data = read();
    } // the browser dropped the picture: draw it again

    const labs = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x0 + x + 0.5 - px,
        dy = y0 + y + 0.5 - py;
      if (dx * dx + dy * dy > r * r) continue;
      const k = (y * w + x) * 4;
      if (!data[k + 3]) continue; // see-through part of a PNG
      const hex = '#' + p3ToSrgb([data[k], data[k + 1], data[k + 2]]).map(v => v.toString(16).padStart(2, '0')).join('');
      labs.push([...hexToLab(hex), dx, dy]);
    }
    if (!labs.length) return false;
    const mid = middleLab(labs),
      patch = sampleRadius(PATCH.SIZE, Math.max(canvas.width, canvas.height));
    onSample(i, labToHex(...mid), patchShades(labs, r, Math.min(r, patch), mid));
    return true;
  }
  function onImgClick(e) {
    if (panned.current) {
      panned.current = false;
      return;
    }
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    const rect = img.getBoundingClientRect();
    // The photo is fitted inside the square box (objectFit: contain), so a tall or wide one
    // has empty bands beside it: measure the tap from the photo's own edge, not the box's
    const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
    const x = e.clientX - rect.left - (rect.width - canvas.width * scale) / 2;
    const y = e.clientY - rect.top - (rect.height - canvas.height * scale) / 2;
    const px = x / scale,
      py = y / scale;
    if (px < 0 || py < 0 || px > canvas.width || py > canvas.height) return; // a tap on an empty band
    // The marker is placed in percent of the box so it stays on its spot when the box resizes
    // (rect is the zoomed photo, so these are percents of the box at 1x)
    if (!sampleAt(active, px, py, radius)) return;
    setError(false);
    followPoint.current = true;
    setLast(active);
    setSaving(null);
    setPoint(active, {
      x: px,
      y: py,
      left: (e.clientX - rect.left) / rect.width * 100,
      top: (e.clientY - rect.top) / rect.height * 100,
      radius
    });
  }

  // The size belongs to the sample it's changed on; the next ones start at the last size set
  function resize(size) {
    setRadius(size);
    if (!point) return;
    setPoint(current, {
      ...point,
      radius: size
    });
    sampleAt(current, point.x, point.y, size);
  }

  // Draw uploaded image to canvas (offscreen) for pixel sampling
  function onImgLoad() {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    // Cap canvas size for performance, with enough detail left for the closest zoom
    const MAX = 2400;
    const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    drawPhoto();
    setPhoto({
      w: canvas.width,
      h: canvas.height,
      max: photoMaxZoom(Math.max(canvas.width, canvas.height), containerRef.current?.clientWidth || 380)
    });
    // Phones: start at the photo, so it, the samples and the buttons fill the screen instead of the menu
    if (slots && window.innerWidth <= 900) containerRef.current?.scrollIntoView({
      block: 'start',
      behavior: 'instant'
    });
  }
  const fileInput = /*#__PURE__*/React.createElement("input", {
    ref: fileInputRef,
    type: "file",
    accept: "image/*",
    style: {
      display: 'none'
    },
    onChange: e => {
      handleFile(e.target.files?.[0], forLips.current);
      e.target.value = '';
    }
  });
  const pickFile = () => {
    forLips.current = false;
    fileInputRef.current?.click();
  };
  const pickLips = () => {
    forLips.current = true;
    fileInputRef.current?.click();
  };
  if (!src && panel) return /*#__PURE__*/React.createElement("div", {
    onDragOver: e => {
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: onDrop,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      fontFamily: 'Hanken Grotesk',
      fontSize: 15,
      lineHeight: 1.45
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: 12
    }
  }, [[SWATCH_PICTURE, '#F3ECE6', 'A swatch or product', 'Find its color on the chart', pickFile, dragOver], [LIPS_PICTURE, '#E9BFA8', 'Lips', 'Take up to 3 samples in Photo match', pickLips, false]].map(([picture, bg, title, text, go, over]) => /*#__PURE__*/React.createElement("button", {
    key: title,
    type: "button",
    className: "photo-choice",
    onClick: go,
    style: over ? {
      borderColor: 'var(--espresso)'
    } : null
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: 150,
      background: bg
    }
  }, picture), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      padding: '14px 16px 18px'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      color: 'var(--espresso)'
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--espresso-mid)'
    }
  }, text))))), error ? /*#__PURE__*/React.createElement("p", {
    role: "alert",
    style: {
      fontWeight: 600,
      color: 'var(--blush-deep)'
    }
  }, "We couldn't open that file. Try a JPG or PNG, or take a screenshot of it and upload that.") : /*#__PURE__*/React.createElement("p", {
    style: {
      color: 'var(--espresso-mid)'
    }
  }, "Your photo stays on your device."), fileInput);
  // 16px keeps iOS from zooming the page on focus
  const nameInput = naming != null && /*#__PURE__*/React.createElement("input", {
    key: naming,
    value: samples[naming].name,
    onChange: e => onName(naming, e.target.value),
    maxLength: 60,
    onBlur: () => samples[naming]?.name.trim() && window.gtag?.('event', 'photo_color_named'),
    placeholder: "Saved. Name it in My Favorites",
    "aria-label": `Name Sample ${naming + 1} in My Favorites`,
    className: "photo-name",
    style: {
      flex: 1,
      minWidth: 0,
      height: 36,
      padding: 0,
      fontFamily: 'Hanken Grotesk',
      fontSize: 16,
      color: 'var(--espresso)',
      background: 'transparent',
      border: 'none',
      borderBottom: '1.5px solid var(--espresso)',
      borderRadius: 0
    }
  });
  const heart = (x, i) => /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setSaving(i);
      onSave(i);
    },
    "aria-pressed": !!x.saved,
    "aria-label": `${x.saved ? 'Remove' : 'Save'} Sample ${i + 1} ${x.saved ? 'from' : 'to'} My Favorites`,
    style: {
      position: 'absolute',
      right: 2,
      top: 2,
      width: 44,
      height: 44,
      padding: 0,
      border: 'none',
      background: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      touchAction: 'manipulation'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 30,
      height: 30,
      borderRadius: '50%',
      background: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--blush-deep)',
      fontSize: 17,
      lineHeight: 1
    }
  }, x.saved ? HEART : '♡'));
  const seeButton = samples.some(Boolean) && onSeeResults && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "photo-see",
    onClick: onSeeResults
  }, matchCount == null ? 'See matches' : `See ${matchCount} ${matchCount === 1 ? 'match' : 'matches'}`);
  if (!src) {
    const box = /*#__PURE__*/React.createElement("div", {
      className: samples.some(Boolean) ? 'photo-link-box' : undefined,
      onDragOver: e => {
        e.preventDefault();
        setDragOver(true);
      },
      onDragLeave: () => setDragOver(false),
      onDrop: onDrop,
      onClick: pickFile,
      role: "button",
      tabIndex: 0,
      "aria-label": "Upload a photo or screenshot",
      onKeyDown: e => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          fileInputRef.current?.click();
        }
      },
      style: {
        width: '100%',
        maxWidth: 380,
        outlineOffset: 4,
        minHeight: 216,
        // short enough for the picture under it to show without scrolling
        border: `2px dashed ${dragOver ? 'var(--blush)' : 'var(--border)'}`,
        borderRadius: 16,
        background: dragOver ? 'rgba(200,120,144,0.06)' : '#fff',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        gap: 10,
        padding: 20,
        textAlign: 'center',
        transition: 'all 0.15s ease'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 36,
        lineHeight: 1,
        color: 'var(--blush)'
      }
    }, "\u2913"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'Gloock',
        fontSize: 20,
        color: 'var(--espresso)'
      }
    }, "Drop a photo or screenshot here"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 12,
        color: 'var(--text-muted)',
        letterSpacing: '0.04em'
      }
    }, "or click to upload \xB7 JPG, PNG, HEIC"), error && /*#__PURE__*/React.createElement("div", {
      role: "alert",
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 13,
        fontWeight: 500,
        color: 'var(--blush-deep)',
        maxWidth: 280,
        marginTop: 8,
        lineHeight: 1.5
      }
    }, "We couldn't open that file. Try a JPG or PNG, or take a screenshot of it and upload that."), /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 12,
        color: 'var(--text-muted)',
        maxWidth: 260,
        marginTop: 4,
        lineHeight: 1.5,
        display: 'flex',
        alignItems: 'center',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontStyle: 'normal'
      }
    }, "\uD83D\uDD12"), /*#__PURE__*/React.createElement("span", null, "Your photo stays on your device \u2014 we never upload or store it.")), fileInput);
    return /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        maxWidth: 380,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }
    }, samples.some(Boolean) && /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        marginBottom: 8
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("h2", {
      style: {
        fontFamily: 'Gloock',
        fontWeight: 400,
        fontSize: 21,
        color: 'var(--espresso)'
      }
    }, "Colors from a photo"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "photo-link-upload",
      onClick: pickFile
    }, "Upload photo")), error && /*#__PURE__*/React.createElement("p", {
      role: "alert",
      className: "photo-link-error"
    }, "We couldn't open that file. Try a JPG or PNG, or take a screenshot of it and upload that."), /*#__PURE__*/React.createElement("div", {
      role: "group",
      "aria-label": "Samples",
      style: {
        display: 'flex',
        gap: 8
      }
    }, samples.map((x, i) => x && /*#__PURE__*/React.createElement("div", {
      key: i,
      "data-link-sample": true,
      style: {
        position: 'relative',
        flex: '1 1 0',
        minWidth: 0,
        maxWidth: 122,
        padding: '6px 6px 8px',
        borderRadius: 12,
        background: '#fff',
        border: '2px solid var(--border)',
        textAlign: 'center',
        fontFamily: 'Hanken Grotesk',
        color: 'var(--espresso)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'block',
        height: 44,
        marginBottom: 6,
        borderRadius: 7,
        background: x.hex
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'block',
        fontSize: 14,
        fontWeight: 600
      }
    }, `Sample ${i + 1}`), /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'block',
        fontSize: 13,
        color: 'var(--text-muted)'
      }
    }, /*#__PURE__*/React.createElement(NoTr, null, x.hex.toUpperCase())), onSave && heart(x, i)))), nameInput && /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex'
      }
    }, nameInput)), box, !samples.some(Boolean) && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", {
      style: {
        fontFamily: 'Gloock',
        fontWeight: 400,
        fontSize: 21,
        color: 'var(--espresso)',
        marginTop: 8
      }
    }, "Where to tap"), /*#__PURE__*/React.createElement(WhereToTap, null)));
  }
  const hint = samples[active] ? `Tap again to move Sample ${active + 1}.` : samples.some(Boolean) ? `Tap another well-lit part for Sample ${active + 1}.` : 'Tap a well-lit part of the lips.';
  const changePhoto = /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: pickFile,
    className: "photo-float",
    style: {
      left: 12,
      padding: '0 16px'
    }
  }, "Change photo");
  const picture = /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("img", {
    ref: imgRef,
    src: src,
    onLoad: onImgLoad,
    onError: onImgError,
    onClick: onImgClick,
    onPointerDown: onPanStart,
    onPointerMove: onPanMove,
    onPointerUp: onPanEnd,
    onPointerCancel: onPanEnd,
    draggable: false,
    alt: "Uploaded",
    style: {
      display: 'block',
      width: '100%',
      height: '100%',
      objectFit: 'contain',
      cursor: 'crosshair',
      transformOrigin: '0 0',
      transform: `translate(${view.x}%, ${view.y}%) scale(${view.z})`,
      // Zoomed in, a swipe moves the photo; at 1x it scrolls the page
      touchAction: view.z > 1 ? 'pinch-zoom' : 'auto',
      userSelect: 'none',
      WebkitUserSelect: 'none'
    }
  }), /*#__PURE__*/React.createElement("canvas", {
    ref: canvasRef,
    style: {
      display: 'none'
    }
  }), points.some(Boolean) &&
  /*#__PURE__*/
  // An SVG, since a small bordered box snaps to whole pixels and comes out oval
  React.createElement("svg", {
    "data-photo-marker": true,
    "aria-hidden": "true",
    width: "100%",
    height: "100%",
    style: {
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none'
    }
  }, points.map((p, i) => p && (slots && i === active ? [[7, 'rgba(42,26,20,0.75)'], [4.5, '#fff']] : slots ? [[2.5, 'rgba(42,26,20,0.45)'], [1.25, '#fff']] : [[3.5, 'rgba(42,26,20,0.6)'], [2, '#fff']]).map(([width, color]) => /*#__PURE__*/React.createElement("circle", {
    key: i + color,
    cx: `${view.x + p.left * view.z}%`,
    cy: `${view.y + p.top * view.z}%`,
    style: {
      r: `calc(${sampleRadius(p.radius, side) / side * 100 * view.z}% + ${width / 2}px)`
    },
    fill: "none",
    stroke: color,
    strokeWidth: width
  })))));
  const zoomButtons = photo.max > 1 && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      right: 10,
      bottom: 10,
      display: 'flex',
      flexDirection: 'column',
      borderRadius: 22,
      overflow: 'hidden',
      background: '#fff',
      boxShadow: '0 0 0 1px var(--border), 0 2px 8px rgba(42,26,20,0.25)'
    }
  }, [[1, 'Zoom in', view.z >= photo.max], [-1, 'Zoom out', view.z <= 1]].map(([step, label, off]) => /*#__PURE__*/React.createElement("button", {
    key: label,
    type: "button",
    className: "photo-zoom",
    "aria-label": label,
    title: label,
    "aria-disabled": off,
    onClick: () => {
      if (!off) zoomBy(step);
    },
    style: {
      padding: 0,
      border: 'none',
      background: 'transparent',
      touchAction: 'manipulation',
      color: 'var(--espresso)',
      outlineOffset: -4,
      opacity: off ? 0.3 : 1,
      cursor: off ? 'default' : 'pointer'
    }
  }, zoomIcon(step > 0))));
  if (panel) return /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 15,
      lineHeight: 1.45,
      color: 'var(--espresso-mid)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      overflow: 'hidden',
      background: 'var(--cream-dark)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: containerRef,
    className: "chart-photo-frame"
  }, picture), changePhoto, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: panel.onClose,
    "aria-label": "Close",
    className: "photo-float",
    style: {
      right: 12,
      width: 44,
      fontSize: 20
    }
  }, "\xD7"), zoomButtons, fileInput), /*#__PURE__*/React.createElement("div", {
    className: "chart-photo-controls"
  }, /*#__PURE__*/React.createElement("div", {
    "aria-live": "polite",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      minHeight: 82
    }
  }, sampledHex && /*#__PURE__*/React.createElement("span", {
    "data-photo-swatch": true,
    style: {
      flex: 'none',
      width: 72,
      height: 72,
      borderRadius: 16,
      background: sampledHex,
      boxShadow: 'inset 0 0 0 1px rgba(42,26,20,0.08)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("h2", {
    id: "chart-photo-title",
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 24,
      lineHeight: 1.2,
      color: 'var(--espresso)'
    }
  }, sampledHex ? describeColor(...hexToLab(sampledHex)) : 'Tap the color you want'), error ? /*#__PURE__*/React.createElement("p", {
    role: "alert",
    style: {
      fontWeight: 600,
      color: 'var(--blush-deep)'
    }
  }, "We couldn't open that file. Try a JPG or PNG.") : sampledHex ? /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement(NoTr, null, sampledHex.toUpperCase())) : /*#__PURE__*/React.createElement("p", null, "For a color on lips, use", ' ', /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => panel.onPhotoMatch(src),
    style: {
      padding: '6px 0',
      margin: '-6px 0',
      border: 'none',
      background: 'none',
      font: 'inherit',
      fontWeight: 600,
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      color: 'var(--blush-deep)',
      cursor: 'pointer'
    }
  }, "Photo match"), "."))), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      minHeight: 44,
      whiteSpace: 'nowrap'
    }
  }, "Circle size", /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 2,
    max: 30,
    value: radius,
    onChange: e => resize(parseInt(e.target.value)),
    className: "dainty-range",
    style: {
      flex: 1,
      minWidth: 0
    }
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "chart-photo-use",
    disabled: !sampledHex,
    onClick: () => panel.onUse(sampledHex)
  }, "Use on the chart")));
  return /*#__PURE__*/React.createElement("div", {
    className: `photo-picker${slots ? ' has-slots' : ''}`,
    style: {
      width: '100%',
      maxWidth: 380,
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: containerRef,
    style: {
      position: 'relative',
      borderRadius: 14,
      overflow: 'hidden',
      border: '1px solid var(--border)',
      background: 'var(--cream-dark)',
      width: '100%',
      aspectRatio: '1/1'
    }
  }, picture, changePhoto, zoomButtons, fileInput), /*#__PURE__*/React.createElement("div", {
    className: "sample-row",
    style: {
      display: 'flex',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      color: 'var(--text-muted)',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      whiteSpace: 'nowrap'
    }
  }, "Circle size"), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 2,
    max: 30,
    value: radius,
    onChange: e => resize(parseInt(e.target.value)),
    className: "dainty-range",
    "aria-label": "Circle size",
    style: {
      flex: 1,
      minWidth: 0
    }
  })), slots && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      minHeight: 44
    }
  }, error ? /*#__PURE__*/React.createElement("p", {
    role: "alert",
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      lineHeight: 1.4,
      fontWeight: 600,
      color: 'var(--blush-deep)'
    }
  }, "We couldn't open that file. Try a JPG or PNG.") : naming != null ? nameInput : /*#__PURE__*/React.createElement("p", {
    "aria-live": "polite",
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      lineHeight: 1.4,
      color: 'var(--espresso-mid)'
    }
  }, hint), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setHelp(true);
      window.gtag?.('event', 'photo_tips_open');
    },
    style: {
      flex: 'none',
      minHeight: 44,
      padding: 0,
      border: 'none',
      background: 'none',
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      fontWeight: 600,
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      color: 'var(--blush-deep)',
      cursor: 'pointer'
    }
  }, "Where to tap")), help && /*#__PURE__*/React.createElement(WhereToTapDialog, {
    onClose: () => setHelp(false)
  }), slots && /*#__PURE__*/React.createElement("div", {
    role: "group",
    "aria-label": "Samples",
    style: {
      display: 'flex',
      gap: 8
    }
  }, samples.map((x, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      position: 'relative',
      flex: '1 1 0',
      minWidth: 0,
      display: 'flex'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "data-photo-slot": true,
    "aria-pressed": i === active,
    onClick: () => {
      setSaving(null);
      onActive(i);
    },
    style: {
      flex: 1,
      minWidth: 0,
      padding: '6px 6px 8px',
      borderRadius: 12,
      background: '#fff',
      cursor: 'pointer',
      touchAction: 'manipulation',
      border: `2px solid ${i === active ? 'var(--espresso)' : 'var(--border)'}`,
      fontFamily: 'Hanken Grotesk',
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: 44,
      marginBottom: 6,
      borderRadius: 7,
      fontSize: 20,
      color: 'var(--text-muted)',
      background: x ? x.hex : '#fff',
      border: x ? 'none' : '1px dashed var(--text-muted)'
    }
  }, x ? '' : /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "+")), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 14,
      fontWeight: 600
    }
  }, `Sample ${i + 1}`), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 13,
      color: 'var(--text-muted)'
    }
  }, x ? /*#__PURE__*/React.createElement(NoTr, null, x.hex.toUpperCase()) : 'Empty')), x && onSave && heart(x, i)))), slots &&
  /*#__PURE__*/
  // Holds its space while there is nothing to clear, so the buttons under it stay put
  React.createElement("button", {
    type: "button",
    onClick: () => {
      clearSamples();
      window.gtag?.('event', 'photo_samples_clear');
    },
    style: {
      alignSelf: 'flex-end',
      minHeight: 44,
      margin: '-12px 0',
      padding: 0,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      visibility: samples.some(Boolean) ? 'visible' : 'hidden',
      fontFamily: 'Hanken Grotesk',
      fontSize: 14,
      fontWeight: 600,
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      color: 'var(--blush-deep)'
    }
  }, "Clear samples"), seeButton);
}

// ── Hex Picker ──────────────────────────────────────────────────────────
// Pick or paste a hex code directly. Useful for matching a specific color
// (an outfit, a paint chip, a screen color) when the wheel doesn't cover it.
// ── Shade explorer (Custom color tab, /lipstick-color-chart/) ────────────────
// A map of every hue at one depth (CIELAB a* across, b* up) with a depth bar.
// The draft color lives in App so the map and its summary — the card beside it on
// desktop, the bar under it when the columns stack — describe the same pick.
// Results only load when the visitor asks for them, and appear underneath.
// ZOOM: half-width of the close-up; GRID: spacing of its dots, wide enough apart that neighbors look different
const EXPLORER = {
  LMIN: 8,
  LMAX: 95,
  SPAN: 80,
  ZOOM: 20,
  GRID: 5
};
// The close-up's dots: a honeycomb on fixed positions (so they don't shift when the view moves) inside
// a* ca±ha, b* cb±hb, within the map's square
function closeupSeeds(ca, cb, ha, hb = ha) {
  const {
      SPAN,
      GRID
    } = EXPLORER,
    row = GRID * 0.866,
    seeds = [];
  for (let j = Math.ceil((cb - hb) / row); j * row <= cb + hb; j++) {
    const off = j % 2 ? GRID / 2 : 0;
    for (let i = Math.ceil((ca - ha - off) / GRID); i * GRID + off <= ca + ha; i++) seeds.push([i * GRID + off, j * row]);
  }
  return seeds.filter(([a, b]) => Math.abs(a) <= SPAN && Math.abs(b) <= SPAN);
}
// The close-up's arrows, which move the view half its width: [direction, a* step, b* step, where on the map]
const CLOSEUP_PANS = [['yellower', 0, 1, {
  top: 8,
  left: '50%',
  marginLeft: 'var(--pan-m)'
}], ['bluer', 0, -1, {
  bottom: 8,
  left: '50%',
  marginLeft: 'var(--pan-m)'
}], ['greener', -1, 0, {
  left: 8,
  top: '50%',
  marginTop: 'var(--pan-m)'
}], ['redder', 1, 0, {
  right: 8,
  top: '50%',
  marginTop: 'var(--pan-m)'
}]];
// input: 16px keeps iOS from zooming the page on focus. title: the picked color's name on the card.
// The words at the ends of the bars and the map's sides: a shade deeper than --espresso-mid, short of --espresso
const EXPLORER_AXIS_INK = '#45291F';
// The muted end of the vividness bar: a little color left, so the bar keeps its hue
const VIVID_MIN = 4;
const EXPLORER_TYPE = {
  eyebrow: 11,
  micro: 11,
  axis: 12,
  link: 12,
  body: 13,
  caption: 14,
  input: 16,
  name: 19,
  title: 27
};
const EXPLORER_STARTS = [['Red', '#b5252c'], ['Pink', '#d66796'], ['Rose-brown', '#bc6567'], ['Mauve', '#9c6c7d'], ['Berry', '#7d2349'], ['Coral', '#d68867'], ['Brown', '#ab745e'], ['Purple', '#986da3'], ['Blue', '#004590'], ['Black', '#1f1f1f']];
// Start-from families that open a Tone and a Depth row: hue (degrees) for [warm, neutral, cool], chroma,
// and which depth a tap on the family opens on. The numbers are chosen so the card names each pick the
// way its chips do (describeColor); Red has its own depths, the red guide's bright / classic / deep.
// Pink's hues sit in the pink guide's tones (warm from 15°, true 0–15°, cool below 0°, pinkKind).
// No chip may land on another family: a pink below lightness 40 is named berry, so Pink's Deep stops
// at 42.5, and Berry has only its deep depth (lighter ones are pinks) and so no Depth row.
// Within those names, the chips sit where the catalogue has lipsticks close to them (counted 2026-12-16
// against the chart's match radius): Brown, Coral, Berry and Pink were moved for that. Cool mauve and
// Purple stay where they are, as few lipsticks are that color; their picks show the nearest (CHART_MIN).
// Tone words need narrow hues: coral is warm only at 55-56°, brown warm above 67° and cool at 42° or less.
// Mauve is muted (below chroma 25, so the pink guide doesn't call it pink). Rose-brown has one hue and
// no Tone row (the card has no warm or cool rose-brown), and stops at Medium: lighter ones are pinks.
// Purple's Deep is named plum on the card (colorFamily: a purple below lightness 40 is plum).
// Blue and Black have no rows: they jump to their EXPLORER_STARTS color.
// The chart opens on this Start-from family (its chip marked, at the color EXPLORER_STARTS gives it)
const CHART_OPENING = 'Rose-brown';
const chartOpeningHex = () => EXPLORER_STARTS.find(([n]) => n === CHART_OPENING)[1];
const START_TONES = ['Warm', 'Neutral', 'Cool'];
const START_DEPTHS = [['Light', 68], ['Medium', 52], ['Deep', 34]];
const START_FAMILIES = {
  Red: {
    hues: [37, 30, 23],
    C: 64,
    depths: [['Bright', 50], ['Medium', 42], ['Deep', 32]],
    open: 1
  },
  Pink: {
    hues: [16.5, 7, 350],
    C: 47,
    depths: [['Light', 65.5], ['Medium', 57], ['Deep', 42.5]],
    open: 1
  },
  'Rose-brown': {
    hues: [23],
    C: 38,
    depths: [['Medium', 53], ['Deep', 43]],
    open: 0
  },
  Mauve: {
    hues: [16.5, 2, 344],
    C: 24.5,
    depths: [['Light', 64], ['Medium', 51], ['Deep', 36]],
    open: 1
  },
  Berry: {
    hues: [16.5, 5, 346],
    C: 38.5,
    depths: [['Deep', 33]],
    open: 0
  },
  // C under coral's "vivid" limits (FAMILY_CHROMA); Deep stays above 45, where coral becomes brick (colorDepth)
  // Neutral Medium is #d68867; Deep has more chroma so it doesn't read brown
  Coral: {
    hues: [56, 48.8, 42],
    C: 40,
    depths: [['Light', 73, 38], ['Medium', 64.1], ['Deep', 50, 44]],
    open: 1
  },
  Brown: {
    hues: [73, 48, 40],
    C: 28,
    depths: [['Light', 67.5], ['Medium', 54], ['Deep', 34.5]],
    open: 1
  },
  // C under 30, or it's coral
  Purple: {
    hues: [329, 320, 311],
    C: 35,
    open: 1
  }
};
// Sunflower layout, same spacing as the color guide card, carried out to the corners of the
// square: the most vivid reds sit beyond the circle that would fit inside it.
const EXPLORER_SEEDS = (() => {
  const {
      SPAN
    } = EXPLORER,
    RMAX = SPAN * Math.SQRT2,
    N = Math.round(560 * 2 / (0.96 * 0.96)),
    EDGE = SPAN * 0.97,
    out = [];
  for (let i = 0; i < N; i++) {
    const r = RMAX * Math.sqrt((i + 0.5) / N),
      t = i * 2.39996323;
    const a = r * Math.cos(t),
      b = r * Math.sin(t);
    if (Math.abs(a) <= EDGE && Math.abs(b) <= EDGE) out.push([a, b]);
  }
  return out;
})();
function labInGamut(L, a, b) {
  const {
    x,
    y,
    z
  } = labToXyz(L, a, b);
  const rgb = xyzToLinearRgb(x, y, z);
  return [rgb.r, rgb.g, rgb.b].every(c => c >= -0.002 && c <= 1.002);
}
// Pull a color toward gray until a screen can show it
function fitToGamut(L, a, b) {
  if (labInGamut(L, a, b)) return [a, b];
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    if (labInGamut(L, a * m, b * m)) lo = m;else hi = m;
  }
  return [a * lo, b * lo];
}

// "Red" is only what the red guide counts as red (redKind). Reddish colors that miss it
// (too muted, too light, too dark) take the name of the family beside them.
function colorFamily(L, a, b) {
  const C = Math.hypot(a, b);
  let h = Math.atan2(b, a) * 180 / Math.PI;
  if (h < 0) h += 360;
  if (C < 12) return L < 22 ? 'black' : L > 88 ? 'white' : 'gray';
  if (redKind(labToHex(L, a, b))) return 'red';
  // Muted pink hues are mauve, or pink / rose when light: pale pinks are low in chroma by nature
  if (C < 30 && (h >= 330 || h < 20)) return L >= 75 ? 'pink' : 'mauve';
  if (C < 30 && h < 30 && L >= 75) return 'rose-brown';
  if (C < 30 && h >= 20 && h < 90) return 'brown';
  if (h >= 305 && h < 335) return L < 40 ? 'plum' : 'purple';
  if (h >= 335 || h < 14) return L < 40 ? 'berry' : 'pink';
  // Rose-brown is a muted color: past its vivid limit (FAMILY_CHROMA) these hues are pink or coral
  if (h < 30 && C > 46 && L >= 40) return h < 23 ? 'pink' : L < 45 ? 'brick' : 'coral';
  if (h < 30) return L < 40 ? 'berry' : 'rose-brown';
  if (h < 60) return L < 45 ? 'brick' : 'coral';
  if (h < 85) return L < 45 ? 'rust' : 'orange';
  if (h < 115) return L >= 82 ? 'yellow' : 'olive';
  if (h < 230) return 'green';
  return 'blue';
}
// Very dark and nearly colorless. The eye can't tell these apart, though the distance formula
// can, so a black pick on the map or the wheel is matched to every black lipstick (see shadeMatchInfo).
function isBlackLab(lab) {
  return !!lab && lab.every(Number.isFinite) && colorFamily(lab[0], lab[1], lab[2]) === 'black';
}
// Per family: [neutral center, "clearly leaning" threshold, band start, band end], in hue degrees.
// A family only gets "warm"/"cool" when the hue is clearly off-center and at least 3° inside
// its band, so a name never points back at the neighboring family.
// Pink follows the pink guide (pinkKind): cool below 0°, warm from 15° (vivid pinks up to 23°, colorFamily).
// The chips' warm hues sit at 16.5°, clear of that line, so their names don't flicker between true and warm.
const FAMILY_TONE = {
  pink: [7.5, 7.5, 335, 26],
  berry: [358, 9, 335, 30],
  coral: [51, 3, 30, 60],
  brick: [51, 4, 30, 60],
  rust: [72.5, 6, 60, 85],
  orange: [72.5, 6, 60, 85],
  brown: [55, 12, 20, 90],
  mauve: [355, 10, 330, 20],
  plum: [320, 6, 305, 335],
  purple: [320, 6, 305, 335],
  blue: [285, 10, 230, 305]
};
function familyTone(fam, h) {
  const c = FAMILY_TONE[fam];
  if (!c) return '';
  const w = (c[3] - c[2] + 360) % 360,
    d = (h - c[2] + 360) % 360;
  if (d > w || Math.min(d, w - d) < 3) return '';
  const off = (h - c[0] + 540) % 360 - 180;
  return off > c[1] ? 'warm' : off < -c[1] ? 'cool' : '';
}
// Chroma limits per family and depth: [25th, 75th percentile] of the catalogue's lipsticks in that
// cell (data-build/catalogue-20261111-24032.json, 2026-12-16; pinks worded by the pink guide left out).
// Below the first a color is "muted", above the second "vivid", so most names carry no chroma word.
// Coral's cells use its own depths (colorDepth). Only cells with 50+ lipsticks; red, pink, mauve and
// brown have their own words or are muted already.
const FAMILY_CHROMA = {
  coral: {
    light: [33, 42],
    medium: [35, 48],
    deep: [35, 46]
  },
  // coral's own depths (colorDepth)
  'rose-brown': {
    light: [16, 21],
    medium: [35, 46],
    deep: [35, 44]
  },
  berry: {
    deep: [35, 44]
  },
  brick: {
    deep: [34, 43]
  },
  plum: {
    deep: [30, 54]
  },
  orange: {
    light: [34, 54]
  }
};
function chromaWord(fam, depth, C) {
  const lim = FAMILY_CHROMA[fam]?.[depth];
  if (!lim) return '';
  return C < lim[0] ? 'muted' : C > lim[1] ? 'vivid' : '';
}
// "Deep cool berry", "Muted rose-brown", "Light coral", "Black": depth, chroma, tone, family, with
// the middle depth left unsaid ("Coral", not "Medium coral"). A red is worded as the red guide
// does, minus its middle depth word "classic": "True red", "Blue-red". A pink the pink guide
// counts (pinkKind) is worded as that guide does, minus "medium": "Pale true pink", "Warm pink", "Vivid pink".
// Coral has its own depths: below 45 it's brick, so its deep starts at 56 to leave it a "Deep coral"
function colorDepth(fam, L) {
  if (fam === 'coral') return L < 56 ? 'deep' : L <= 69 ? 'medium' : 'light';
  return L < 45 ? 'deep' : L <= 60 ? 'medium' : 'light';
}
function describeColor(L, a, b) {
  const fam = colorFamily(L, a, b);
  const cap = s => s[0].toUpperCase() + s.slice(1);
  if (fam === 'red') return cap(redLabel(labToHex(L, a, b)).replace(/^classic /, ''));
  const pink = pinkLabel(labToHex(L, a, b));
  // The pink guide counts pinks from chroma 25, the chart's families from 30 (below is mauve): between
  // the two, the pink is named muted, as the eye sees it ("Muted true pink", "Light muted cool pink")
  if (pink) {
    const words = pink.split(' ');
    if (Math.hypot(a, b) < 30 && words.length === 3) words.splice(1, 0, 'muted');
    return cap(words.filter(w => w !== 'medium').join(' '));
  }
  if (['black', 'white', 'gray'].includes(fam)) return cap(fam);
  let h = Math.atan2(b, a) * 180 / Math.PI;
  if (h < 0) h += 360;
  // Pinkish families are "pale" from the pink guide's pale lightness (72), so a name that was
  // "Pale … pink" on the way up doesn't turn back into "Light …" nearer white
  const depth = colorDepth(fam, L) === 'light' && L >= 72 && ['pink', 'mauve', 'rose-brown'].includes(fam) ? 'pale' : colorDepth(fam, L);
  const words = [depth === 'medium' ? '' : depth, chromaWord(fam, depth, Math.hypot(a, b)), familyTone(fam, h), fam];
  return cap(words.filter(Boolean).join(' '));
}

// A draft is the depth plus the spot aimed at on the map; the color shown is that
// spot pulled into what a screen can display at that depth.
function draftFromLab([L, a, b]) {
  return {
    L: Math.max(EXPLORER.LMIN, Math.min(EXPLORER.LMAX, L)),
    ta: a,
    tb: b
  };
}
// The color chart's name for a hex ("Warm pink"), as its card shows it
function chartColorName(hex) {
  return draftColor(draftFromLab(hexToLab(hex))).name;
}
function draftColor(draft) {
  const [a, b] = fitToGamut(draft.L, draft.ta, draft.tb);
  return {
    L: draft.L,
    a,
    b,
    hex: labToHex(draft.L, a, b),
    name: describeColor(draft.L, a, b)
  };
}

// The color a Start-from family gives at one tone (index into START_TONES) and depth (index into its depths)
// (a depth may carry its own chroma as a third value, e.g. Coral's)
function startLab(fam, ti, di) {
  const f = START_FAMILIES[fam],
    [, L, C = f.C] = (f.depths || START_DEPTHS)[di],
    r = f.hues[ti] * Math.PI / 180;
  return [L, ...fitToGamut(L, C * Math.cos(r), C * Math.sin(r))];
}
// While a Red tone is picked, the depth bar keeps the tone. At one hue, a red made lighter reads as the
// opposite tone of the family it turns into (a blue-red becomes a warm, salmon pink; an orange-red a cool
// coral), and the same happens near black (berry, brick), since reds sit at the edge of those families.
// So past the reds the bar turns the hue toward the matching chip of the next family, quickly, where the
// color stops being red (so no step is named the wrong tone), and the chroma toward it more gently.
// Per tone (START_TONES order): the lighter end, a chip [family, tone, depth], and the deeper end [hue, chroma].
// Checked 2026-12-16 by the names along each path: Bright blue-red → Vivid pink → Cool pink → Pale cool pink,
// Deep blue-red → Deep vivid cool berry → Deep cool berry; Bright orange-red → Vivid warm coral → Light warm coral.
const RED_PATH = [{
  light: ['Coral', 0, 0],
  deep: [56, 40]
}, {
  light: ['Pink', 0, 0],
  deep: [30, 50]
}, {
  light: ['Pink', 2, 0],
  deep: [346, 40]
}];
const RED_PATH_LIGHT_HUE = [48, 53],
  RED_PATH_DEEP = [21, 20, 10]; // hue turns between these lightnesses; deep chroma reached by 10
function redPathLab(ti, L) {
  const lch = lab => [Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1]) * 180 / Math.PI];
  const ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const turn = (h0, h1, t) => h0 + ((h1 - h0 + 540) % 360 - 180) * t;
  const [C0, h0] = lch(startLab('Red', ti, 0)),
    path = RED_PATH[ti];
  let C = C0,
    h = h0;
  if (L > 50) {
    const end = startLab(...path.light),
      [Ct, ht] = lch(end);
    C = C0 + (Ct - C0) * ramp(L, 50, end[0]);
    h = turn(h0, ht, ramp(L, ...RED_PATH_LIGHT_HUE));
  } else if (L < RED_PATH_DEEP[0]) {
    const [hd, Cd] = path.deep;
    C = C0 + (Cd - C0) * ramp(L, RED_PATH_DEEP[0], RED_PATH_DEEP[2]);
    h = turn(h0, hd, ramp(L, RED_PATH_DEEP[0], RED_PATH_DEEP[1]));
  }
  const r = h * Math.PI / 180;
  return [L, ...fitToGamut(L, C * Math.cos(r), C * Math.sin(r))];
}

// How many lipsticks the results would show for this color, and the nearest one. Same
// rule as the results (matchBand over the closest 500, minus discontinued shades, which
// the results hide until asked). One pass and normally no sorting, so it can run while
// the dot is dragged. A black pick counts every black lipstick instead, as the results do.
function shadeMatchInfo(hex, maxDeltaE) {
  const lab = hexToLab(hex),
    black = isBlackLab(lab);
  let rows = [],
    best = Infinity,
    nearest = null,
    blacks = 0;
  for (const p of REAL_PRODUCTS) {
    const d = deltaE(lab, p.lab);
    rows.push([d, p.discontinued]);
    if (d < best) {
      best = d;
      nearest = p;
    }
    if (black && !p.discontinued && isBlackLab(p.lab)) blacks++;
  }
  if (black) return {
    hex,
    best,
    nearest,
    black,
    count: blacks
  };
  const cut = bandCut(best, maxDeltaE, lab);
  let band = rows.filter(r => r[0] <= cut),
    floored = false;
  // Fewer than CHART_MIN on sale in the band shows the closest until that many are (as matchBand does);
  // more than 500 shows the closest 500 (getClosestColors' limit)
  if (band.filter(r => !r[1]).length < CHART_MIN) {
    rows.sort((a, b) => a[0] - b[0]);
    band = [];
    let onSale = 0;
    for (const r of rows) {
      if (onSale >= CHART_MIN && r[0] > cut) break;
      band.push(r);
      if (!r[1]) onSale++;
    }
    floored = true;
  }
  if (band.length > 500) band = rows.sort((a, b) => a[0] - b[0]).slice(0, 500);
  return {
    hex,
    best,
    nearest,
    floored,
    count: band.filter(r => !r[1]).length
  };
}
// What the card and the bar say about the current pick
function shadeSummary(info) {
  if (!info) return {
    loading: true,
    text: 'Loading the catalogue…'
  };
  if (info.best > NO_MATCH_DELTA_E && !info.black || !info.count) return {
    noMatch: true,
    text: 'No close matches here.',
    nearHex: info.nearest.hex
  };
  const n = info.count.toLocaleString('en-US');
  // Same wording whether or not the nearest were added to make up CHART_MIN
  const word = info.count === 1 ? 'result' : 'results';
  return {
    n,
    text: `${n} ${word}`,
    cta: `See ${n} ${word} →`
  };
}

// The color chart says how many results are a step lighter and a step deeper (on the card on desktop, under
// the results sheet's header on a phone), since visitors forget the depth bar finds more. A step is a change of 6 in lightness at
// the same spot on the map: a little under twice CHART_RADIUS in CIEDE2000 at most depths, so a step's
// lipsticks are mostly new and none in between are skipped. Counted as the button counts (shadeMatchInfo).
const CHART_DEPTH_STEP = 6;
function chartDepthSteps(hex, maxDeltaE) {
  const [L, a, b] = hexToLab(hex);
  return [['lighter', 1], ['deeper', -1]].map(([side, k]) => {
    const L2 = L + k * CHART_DEPTH_STEP;
    if (L2 < EXPLORER.LMIN || L2 > EXPLORER.LMAX) return null;
    const c = draftColor({
        L: L2,
        ta: a,
        tb: b
      }),
      info = shadeMatchInfo(c.hex, maxDeltaE);
    return shadeSummary(info).noMatch ? null : {
      side,
      hex: c.hex,
      count: info.count
    };
  }).filter(Boolean);
}
const EXPLORER_CTA = {
  fontFamily: 'Hanken Grotesk',
  fontSize: EXPLORER_TYPE.link,
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  background: 'var(--espresso)',
  color: 'var(--cream)',
  border: 'none',
  borderRadius: 40,
  cursor: 'pointer'
};

// How many of the opening red's photos the color chart loads before its results are asked for
// (about what shows without scrolling); once per page load
const PREFETCH_PHOTOS = 12;
// Desktop: how long keyboard steps on the chart must pause before the results beside the map follow them
const CHART_LIVE_MS = 300;
const chartWide = () => window.innerWidth > 900;
let chartPrefetched = false;
// Set once the app has mounted: a chart that mounts before it is the page the visitor landed on
let appMounted = false;

// Custom color map use, so visitors who explore without asking for results still show up in analytics.
// Moving the dot or the depth bar sends one event per visit, not one per drag step.
const exploreSent = new Set();
function trackExplore(action, params, once) {
  if (once) {
    if (exploreSent.has(action)) return;
    exploreSent.add(action);
  }
  window.gtag?.('event', 'shade_explore', {
    action,
    ...params
  });
}
function ShadeExplorer({
  draft,
  color,
  origin,
  zoom,
  onZoom,
  info,
  committed,
  pinned,
  onDraft,
  onStep,
  onCommit,
  onJump,
  linkHex,
  onHex,
  onPhotoMatch,
  onKeepPhoto,
  onRemovePhoto,
  wishlist,
  dataReady
}) {
  const {
      LMIN,
      LMAX,
      SPAN,
      ZOOM,
      GRID
    } = EXPLORER,
    TYPE = EXPLORER_TYPE;
  const [stacked, setStacked] = useState(() => window.innerWidth <= 900);
  const [liveMsg, setLiveMsg] = useState('');
  // The last Start-from family pick, with its Tone and Depth rows. Once the dot leaves the color they picked
  // (map, depth bar, arrow keys), the rows fold away so "Or browse" is one row again: only after the pointer
  // is released, since they sit above the map and the depth bar and would slide them out from under a drag,
  // and the page scrolls by the height taken away so the map stays where it was on screen.
  // On the opening color (no link), the opening family's chip is marked from the start
  const [start, setStart] = useState(() => {
    if (linkHex) return null;
    const f = START_FAMILIES[CHART_OPENING],
      ti = f.hues.length > 1 ? 1 : 0,
      hex = labToHex(...startLab(CHART_OPENING, ti, f.open));
    return hex === color.hex ? {
      fam: CHART_OPENING,
      ti,
      di: f.open,
      hex
    } : null;
  }); // { fam, ti, di, hex }
  const sel = start,
    onStart = !!start && start.hex === color.hex;
  // A Red tone's path for the depth bar (redPathLab): set by a Red chip, followed while the dot is where the
  // chip or the bar last put it, so a move on the map, the vividness bar or a typed code ends it
  const [redPath, setRedPath] = useState(null); // { ti, hex }
  const onRedPath = !!redPath && redPath.hex === color.hex;
  const mapEl = React.useRef(null);
  const held = React.useRef(false),
    shiftFrom = React.useRef(null);
  const [released, setReleased] = useState(0);
  useEffect(() => {
    const up = () => {
      if (held.current) {
        held.current = false;
        setReleased(n => n + 1);
      }
    };
    // Capture phase: the dot's own handlers stop the release from bubbling
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => {
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
  }, []);
  useEffect(() => {
    if (!start || onStart || held.current) return;
    shiftFrom.current = mapEl.current ? mapEl.current.getBoundingClientRect().top : null;
    setStart(null);
  }, [start, onStart, released]);
  React.useLayoutEffect(() => {
    if (shiftFrom.current == null || !mapEl.current) return;
    const moved = mapEl.current.getBoundingClientRect().top - shiftFrom.current;
    shiftFrom.current = null;
    if (moved) window.scrollBy(0, moved);
  }, [start]);
  const drag = React.useRef({}); // mouse: dragging the map · dot: dragging the marker · tap: a touch that may still be a tap

  useEffect(() => {
    const onResize = () => setStacked(window.innerWidth <= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Stacked layout: on opening the chart (a tab, the home page's options, or landing on its page), its headline goes
  // to the top of the screen, so the map shows in full above the bar at the bottom. On landing, only while the page
  // is still at its top: a position the visitor or the browser (Back, refresh) has set is kept. A link that opens
  // results instead brings the map up (below).
  const headEl = React.useRef(null);
  useEffect(() => {
    if (window.innerWidth > 900 || committed) return;
    const landed = !appMounted;
    const go = () => {
      if (!headEl.current || landed && window.scrollY > 10) return;
      window.scrollTo({
        top: headEl.current.getBoundingClientRect().top + window.scrollY - 12,
        behavior: 'auto'
      });
    };
    const f = requestAnimationFrame(go);
    return () => cancelAnimationFrame(f);
  }, []);
  // Stacked layout: when the results sheet opens, bring the map to the top of the screen so it shows above the sheet
  useEffect(() => {
    if (!committed || !stacked) return;
    const t = setTimeout(() => {
      if (!mapEl.current) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: mapEl.current.getBoundingClientRect().top + window.scrollY - 12,
        behavior: reduce ? 'auto' : 'smooth'
      });
    }, 80);
    return () => clearTimeout(t);
  }, [committed]);
  const summary = shadeSummary(info);
  const before = origin && draftColor(origin),
    moved = !!before && before.hex !== color.hex;
  const hexLabel = color.hex.toUpperCase();
  // One announcement after the visitor pauses, not one per drag step
  useEffect(() => {
    const t = setTimeout(() => setLiveMsg(`${color.name}, ${summary.text}`), 700);
    return () => clearTimeout(t);
  }, [color.name, summary.text]);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // The map shows the whole a*b* square, or, zoomed, the close-up around where the pick was
  const ca = zoom ? zoom.a : 0,
    cb = zoom ? zoom.b : 0,
    half = zoom ? ZOOM : SPAN;
  const px = v => ((v - ca + half) / (2 * half) * 100).toFixed(2) + '%';
  const py = v => ((cb + half - v) / (2 * half) * 100).toFixed(2) + '%';
  // Picks made in the close-up are steps: they keep the color chosen before zooming for "Return to"
  const send = zoom ? onStep : onDraft;
  function moveTo(a, b) {
    // Each dot stands for the colors around it: a pick on the map lands on the nearest dot, so two
    // picks are either the same shade or visibly different (a typed hex code is still exact)
    trackExplore(zoom ? 'map_closeup' : 'map', {}, true);
    if (dots.length) {
      const d = dots.reduce((best, dot) => Math.hypot(dot.a - a, dot.b - b) < Math.hypot(best.a - a, best.b - b) ? dot : best);
      return send({
        L: draft.L,
        ta: d.a,
        tb: d.b
      });
    }
    const [fa, fb] = fitToGamut(draft.L, clamp(a, Math.max(-SPAN, ca - half), Math.min(SPAN, ca + half)), clamp(b, Math.max(-SPAN, cb - half), Math.min(SPAN, cb + half)));
    send({
      L: draft.L,
      ta: fa,
      tb: fb
    });
  }
  function fromPoint(x, y) {
    const r = mapEl.current.getBoundingClientRect();
    moveTo(ca + ((x - r.left) / r.width * 2 - 1) * half, cb + (1 - (y - r.top) / r.height * 2) * half);
  }
  // A pick that lands outside the close-up (a chip, a hex code, a change of depth) brings the close-up with it.
  // Only when the pick changes: the arrows move the view away from the pick and it stays there.
  const zoomRef = React.useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const z = zoomRef.current;
    if (z && (Math.abs(color.a - z.a) > ZOOM || Math.abs(color.b - z.b) > ZOOM)) onZoom({
      a: color.a,
      b: color.b
    });
  }, [color.a, color.b]);
  const isTap = e => drag.current.tap && Math.hypot(e.clientX - drag.current.tap.x, e.clientY - drag.current.tap.y) <= 10;
  const Lk = Math.round(draft.L);
  const dots = React.useMemo(() => {
    // Close-up: a honeycomb of large dots
    const seeds = zoom ? closeupSeeds(ca, cb, half) : EXPLORER_SEEDS;
    return seeds.filter(([a, b]) => labInGamut(Lk, a, b)).map(([a, b]) => ({
      a,
      b,
      x: px(a),
      y: py(b),
      c: labToHex(Lk, a, b)
    }));
  }, [Lk, zoom]);
  // An arrow shows where a step that way brings new colors into view: the strip just past that edge has a dot
  const pans = React.useMemo(() => !zoom ? [] : CLOSEUP_PANS.filter(([, da, db]) => closeupSeeds(ca + da * (half + ZOOM / 2), cb + db * (half + ZOOM / 2), da ? ZOOM / 2 : half, db ? ZOOM / 2 : half).some(([a, b]) => (da ? da * (a - ca) > half : db * (b - cb) > half) && labInGamut(Lk, a, b))), [Lk, zoom]);
  const stops = [];
  for (let l = LMAX; l >= LMIN; l -= 6) {
    if (onRedPath) {
      stops.push(labToHex(...redPathLab(redPath.ti, l)));
      continue;
    }
    const [fa, fb] = fitToGamut(l, draft.ta, draft.tb);
    stops.push(labToHex(l, fa, fb));
  }
  function pickStart(fam, ti, di, row) {
    const lab = startLab(fam, ti, di);
    trackExplore(row, {
      name: row === 'tone' ? START_TONES[ti] : row === 'depth_chip' ? (START_FAMILIES[fam].depths || START_DEPTHS)[di][0] : fam
    });
    setStart({
      fam,
      ti,
      di,
      hex: labToHex(...lab)
    });
    setRedPath(fam === 'Red' ? {
      ti,
      hex: draftColor(draftFromLab(lab)).hex
    } : null);
    onDraft(draftFromLab(lab));
  }
  const startChip = (name, hex, on, onClick, glyph, className) => /*#__PURE__*/React.createElement("button", {
    key: name,
    type: "button",
    "aria-pressed": on,
    onClick: onClick,
    className: className,
    style: {
      flex: 'none',
      whiteSpace: 'nowrap',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minHeight: stacked ? 44 : 0,
      padding: '6px 14px 6px 7px',
      borderRadius: 20,
      border: `1.5px solid ${on ? 'var(--espresso)' : 'var(--border)'}`,
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer'
    }
  }, glyph ? /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 18,
      height: 18,
      borderRadius: '50%',
      background: 'var(--cream-dark)',
      color: 'var(--espresso)',
      fontSize: 12,
      fontWeight: 600,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, glyph) : /*#__PURE__*/React.createElement("span", {
    style: {
      width: 18,
      height: 18,
      borderRadius: '50%',
      background: hex
    }
  }), name);
  // The label has a fixed width so the chips of the three rows line up
  const startRow = (label, chips, group) => /*#__PURE__*/React.createElement("div", {
    role: group ? 'group' : undefined,
    "aria-label": group ? label : undefined,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '2px 0',
      flexWrap: stacked ? 'nowrap' : 'wrap',
      overflowX: stacked ? 'auto' : 'visible',
      scrollbarWidth: 'none'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 'none',
      fontSize: TYPE.eyebrow,
      lineHeight: 1.15,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color: 'var(--espresso-mid)',
      fontWeight: 500,
      width: stacked ? 52 : 72
    }
  }, label), chips);
  const axisWord = {
    fontSize: TYPE.axis,
    color: EXPLORER_AXIS_INK,
    lineHeight: 1,
    textAlign: 'center',
    pointerEvents: 'none'
  };
  // A gradient bar with the pick's marker and a range input over it: the depth bar and the vividness bar
  const [barFocus, setBarFocus] = useState('');
  // The bar follows the pointer itself instead of leaving it to the range input: iPhone Safari only drags a
  // range input when the touch starts on its own (invisible) thumb, which doesn't sit exactly under the marker,
  // so a touch on the marker could do nothing. The input stays for the keyboard and screen readers.
  const barDrag = React.useRef(null);
  const barPointer = input => {
    const {
      min,
      max,
      onChange
    } = input.props;
    const setFrac = (e, offset) => {
      const r = e.currentTarget.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width - offset));
      const value = Math.round(+min + f * (max - min));
      if (String(value) !== String(input.props.value)) onChange({
        target: {
          value: String(value)
        }
      });
    };
    return {
      onPointerDown: e => {
        if (e.button) return;
        const r = e.currentTarget.getBoundingClientRect(),
          f = (e.clientX - r.left) / r.width;
        const at = (input.props.value - min) / (max - min);
        // A touch on or near the marker grabs it where it is; one elsewhere on the bar jumps there
        const offset = Math.abs(f - at) * r.width <= 16 ? f - at : 0;
        barDrag.current = {
          id: e.pointerId,
          offset
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.parentNode.querySelector('input')?.focus({
          preventScroll: true
        });
        setFrac(e, offset);
      },
      onPointerMove: e => {
        if (barDrag.current?.id === e.pointerId) setFrac(e, barDrag.current.offset);
      },
      onPointerUp: () => {
        barDrag.current = null;
      },
      onPointerCancel: () => {
        barDrag.current = null;
      }
    };
  };
  const gradientBar = (id, ends, stops, at, input) => /*#__PURE__*/React.createElement("div", {
    id: `chart-bar-${id}`,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: TYPE.axis,
      color: EXPLORER_AXIS_INK,
      letterSpacing: '0.03em'
    }
  }, /*#__PURE__*/React.createElement("span", null, ends[0]), /*#__PURE__*/React.createElement("span", null, ends[1])), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 18
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 6,
      border: '1px solid var(--border)',
      background: `linear-gradient(to right,${stops.join(',')})`,
      boxShadow: barFocus === id ? '0 0 0 2px var(--cream), 0 0 0 4px var(--espresso)' : 'none'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: -4,
      bottom: -4,
      left: `${at * 100}%`,
      width: 10,
      marginLeft: -5,
      borderRadius: 5,
      background: color.hex,
      border: '2.5px solid #fff',
      boxShadow: '0 0 0 1.5px var(--espresso)',
      pointerEvents: 'none'
    }
  }), React.cloneElement(input, {
    onFocus: e => {
      if (e.target.matches(':focus-visible')) setBarFocus(id);
    },
    onBlur: () => setBarFocus(''),
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: -10,
      bottom: -10,
      width: '100%',
      height: 'calc(100% + 20px)',
      margin: 0,
      opacity: 0,
      pointerEvents: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", _extends({
    "aria-hidden": "true"
  }, barPointer(input), {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: -10,
      bottom: -10,
      cursor: 'pointer',
      touchAction: 'pan-y'
    }
  }))));
  const depthBar = gradientBar('depth', ['Lighter', 'Deeper'], stops, (LMAX - draft.L) / (LMAX - LMIN), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: LMIN,
    max: LMAX,
    step: "1",
    value: Math.round(LMIN + LMAX - draft.L),
    onChange: e => {
      trackExplore('depth_bar', {}, true);
      const L = LMIN + LMAX - +e.target.value;
      if (!onRedPath) return send({
        ...draft,
        L
      });
      const d = draftFromLab(redPathLab(redPath.ti, L));
      setRedPath({
        ti: redPath.ti,
        hex: draftColor(d).hex
      });
      send(d);
    },
    "aria-label": "Depth",
    "aria-valuetext": `${draft.L < 45 ? 'deep' : draft.L <= 60 ? 'medium' : 'light'}, lightness ${Math.round(draft.L)} of 100`
  }));
  // Vividness: the same hue and depth, from grayish (center of the map) to the most vivid a screen shows
  // (or the map's edge). The hue is kept from the last pick that had one, so passing near gray doesn't lose it.
  const hueRef = React.useRef(0);
  if (Math.hypot(color.a, color.b) >= VIVID_MIN) hueRef.current = Math.atan2(color.b, color.a);
  const hue = hueRef.current,
    cosH = Math.cos(hue),
    sinH = Math.sin(hue);
  const vividMax = React.useMemo(() => {
    const edge = SPAN / Math.max(Math.abs(cosH), Math.abs(sinH));
    return Math.max(VIVID_MIN + 1, Math.hypot(...fitToGamut(draft.L, edge * cosH, edge * sinH)));
  }, [draft.L, hue]);
  const vivid = Math.max(0, Math.min(1, (Math.hypot(color.a, color.b) - VIVID_MIN) / (vividMax - VIVID_MIN)));
  const vividStops = [];
  for (let i = 0; i <= 10; i++) {
    const c = VIVID_MIN + (vividMax - VIVID_MIN) * i / 10;
    vividStops.push(labToHex(draft.L, c * cosH, c * sinH));
  }
  const vividBar = gradientBar('vivid', ['Muted', 'Vivid'], vividStops, vivid, /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: "0",
    max: "100",
    step: "1",
    value: Math.round(vivid * 100),
    onChange: e => {
      trackExplore('vivid_bar', {}, true);
      const c = VIVID_MIN + (vividMax - VIVID_MIN) * e.target.value / 100;
      send({
        L: draft.L,
        ta: c * cosH,
        tb: c * sinH
      });
    },
    "aria-label": "Vividness",
    "aria-valuetext": `${color.name}, vividness ${Math.round(vivid * 100)} of 100`
  }));
  return /*#__PURE__*/React.createElement("div", {
    onPointerDownCapture: () => {
      held.current = true;
    },
    style: {
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("p", {
    ref: headEl,
    style: {
      fontFamily: 'Gloock',
      fontSize: stacked ? 19 : 21,
      color: 'var(--espresso)',
      lineHeight: 1.25,
      whiteSpace: 'nowrap'
    }
  }, "Start from a lipstick, a photo or a hex", /*#__PURE__*/React.createElement("span", {
    className: "chart-hex-code"
  }, " code")), /*#__PURE__*/React.createElement("p", {
    "aria-live": "polite",
    style: {
      position: 'absolute',
      width: 1,
      height: 1,
      margin: -1,
      overflow: 'hidden',
      clip: 'rect(0 0 0 0)',
      whiteSpace: 'nowrap'
    }
  }, liveMsg), /*#__PURE__*/React.createElement(ChartSearch, {
    stacked: stacked,
    linkHex: linkHex,
    wishlist: wishlist,
    colorHex: color.hex,
    dataReady: dataReady,
    onHex: hex => {
      setStart(null);
      onHex(hex);
    },
    onPhotoMatch: onPhotoMatch,
    onKeepPhoto: onKeepPhoto,
    onRemovePhoto: onRemovePhoto
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, startRow('Or browse', EXPLORER_STARTS.map(([name, hex]) => START_FAMILIES[name] ? startChip(name, hex, sel?.fam === name, () => pickStart(name, START_FAMILIES[name].hues.length > 1 ? 1 : 0, START_FAMILIES[name].open, 'start_from')) : startChip(name, hex, hex === color.hex, () => {
    setStart(null);
    trackExplore('start_from', {
      name
    });
    onDraft(draftFromLab(hexToLab(hex)));
  }))), sel && START_FAMILIES[sel.fam].hues.length > 1 && startRow('Tone', START_TONES.map((name, ti) => startChip(name, labToHex(...startLab(sel.fam, ti, sel.di)), onStart && sel.ti === ti, () => pickStart(sel.fam, ti, sel.di, 'tone'))), true), sel && (START_FAMILIES[sel.fam].depths || START_DEPTHS).length > 1 && startRow('Depth', (START_FAMILIES[sel.fam].depths || START_DEPTHS).map(([name], di) => startChip(name, labToHex(...startLab(sel.fam, sel.ti, di)), onStart && sel.di === di, () => pickStart(sel.fam, sel.ti, di, 'depth_chip'))), true)), depthBar, vividBar, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4,
      alignItems: 'stretch',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      ...axisWord,
      writingMode: 'vertical-rl',
      alignSelf: 'center',
      flex: 'none',
      transform: 'rotate(180deg)'
    }
  }, "greener"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: axisWord
  }, "yellower"), /*#__PURE__*/React.createElement("div", {
    ref: mapEl,
    onPointerDown: e => {
      // Mouse: drag anywhere. Touch and pen: the page scrolls over the map, a tap places the dot
      if (e.pointerType === 'mouse') {
        drag.current.mouse = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        fromPoint(e.clientX, e.clientY);
      } else drag.current.tap = {
        x: e.clientX,
        y: e.clientY
      };
    },
    onPointerMove: e => {
      if (drag.current.mouse) fromPoint(e.clientX, e.clientY);else if (drag.current.tap && !isTap(e)) drag.current.tap = null;
    },
    onPointerUp: e => {
      if (isTap(e)) fromPoint(e.clientX, e.clientY);
      drag.current.tap = null;
      drag.current.mouse = false;
    },
    onPointerCancel: () => {
      drag.current.tap = null;
      drag.current.mouse = false;
    },
    style: {
      position: 'relative',
      width: '100%',
      aspectRatio: '1 / 1',
      background: 'var(--cream)',
      borderRadius: 20,
      overflow: 'hidden',
      boxShadow: '0 0 0 1px var(--border)',
      touchAction: stacked ? 'pan-y' : 'none',
      cursor: 'crosshair'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: px(0),
      top: 0,
      bottom: 0,
      width: 1,
      background: '#D8C8BC',
      pointerEvents: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: py(0),
      left: 0,
      right: 0,
      height: 1,
      background: '#D8C8BC',
      pointerEvents: 'none'
    }
  }), dots.map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      position: 'absolute',
      left: d.x,
      top: d.y,
      width: zoom ? '11%' : '3.2%',
      aspectRatio: '1 / 1',
      borderRadius: '50%',
      transform: 'translate(-50%,-50%)',
      background: d.c,
      pointerEvents: 'none'
    }
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": `Color picker: ${color.name}, ${hexLabel}. Arrow keys move it; hold Shift for bigger steps.`,
    "aria-describedby": "shade-map-help",
    onKeyDown: e => {
      const s = zoom ? GRID : e.shiftKey ? 12 : 6,
        m = {
          ArrowLeft: [-s, 0],
          ArrowRight: [s, 0],
          ArrowUp: [0, s],
          ArrowDown: [0, -s]
        }[e.key];
      if (!m) return;
      e.preventDefault();
      const a = color.a + m[0],
        b = color.b + m[1];
      // Past the close-up's edge: the nearest dot there, and the view follows it
      if (zoom && (Math.abs(a - ca) > half || Math.abs(b - cb) > half)) {
        const near = closeupSeeds(a, b, GRID).filter(([sa, sb]) => labInGamut(Lk, sa, sb));
        if (near.length) {
          const [ta, tb] = near.reduce((p, q) => Math.hypot(q[0] - a, q[1] - b) < Math.hypot(p[0] - a, p[1] - b) ? q : p);
          trackExplore('map_closeup', {}, true);
          return send({
            L: draft.L,
            ta,
            tb
          });
        }
      }
      moveTo(a, b);
    },
    onPointerDown: e => {
      // Remember where on the marker it was grabbed, so the drag moves its center, not the fingertip's spot
      const r = e.currentTarget.getBoundingClientRect();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current.dot = {
        x: e.clientX,
        y: e.clientY,
        dx: e.clientX - (r.left + r.width / 2),
        dy: e.clientY - (r.top + r.height / 2),
        moved: false
      };
    },
    onPointerMove: e => {
      const g = drag.current.dot;
      if (!g) return;
      e.stopPropagation();
      // A press that barely moves is not a drag: the marker stays where it is
      if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
      g.moved = true;
      fromPoint(e.clientX - g.dx, e.clientY - g.dy);
    },
    onPointerUp: e => {
      e.stopPropagation();
      drag.current.dot = null;
      drag.current.tap = null;
    },
    onPointerCancel: e => {
      e.stopPropagation();
      drag.current.dot = null;
      drag.current.tap = null;
    },
    style: {
      touchAction: 'none',
      position: 'absolute',
      left: px(color.a),
      top: py(color.b),
      width: 34,
      height: 34,
      margin: '-17px 0 0 -17px',
      padding: 0,
      borderRadius: '50%',
      border: '3px solid #fff',
      background: color.hex,
      boxShadow: '0 0 0 1.5px var(--espresso), 0 4px 14px rgba(42,26,20,0.35)',
      cursor: 'grab',
      outlineOffset: 4
    }
  }), pans.map(([dir, da, db, at]) => /*#__PURE__*/React.createElement("button", {
    key: dir,
    type: "button",
    "aria-label": `Show ${dir} shades`,
    title: `Show ${dir} shades`,
    onPointerDown: e => e.stopPropagation(),
    onPointerUp: e => e.stopPropagation(),
    onClick: () => {
      trackExplore('map_pan', {
        name: dir
      });
      onZoom({
        a: ca + da * ZOOM,
        b: cb + db * ZOOM
      });
    },
    style: {
      '--pan-m': stacked ? '-22px' : '-18px',
      position: 'absolute',
      zIndex: 2,
      ...at,
      width: stacked ? 44 : 36,
      height: stacked ? 44 : 36,
      padding: 0,
      borderRadius: '50%',
      border: '1.5px solid var(--espresso)',
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 2px 8px rgba(42,26,20,0.18)'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    "aria-hidden": "true",
    width: "18",
    height: "18",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    style: {
      transform: `rotate(${{
        yellower: 0,
        redder: 90,
        bluer: 180,
        greener: 270
      }[dir]}deg)`
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 15l6-6 6 6"
  }))))), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: axisWord
  }, "bluer")), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      ...axisWord,
      writingMode: 'vertical-rl',
      alignSelf: 'center',
      flex: 'none'
    }
  }, "redder")), /*#__PURE__*/React.createElement("p", {
    id: "shade-map-help",
    style: {
      fontSize: TYPE.body,
      lineHeight: 1.6,
      color: 'var(--espresso-mid)',
      textAlign: 'center'
    }
  }, zoom ? `Close-up of the shades around your pick. ${stacked ? 'Tap a spot to choose, or drag the dot.' : 'Select or drag to choose one.'}` : stacked ? 'Tap a spot to choose, or drag the dot.' : 'Select or drag across the map to explore colors.'), stacked && /*#__PURE__*/React.createElement(ShadeZoomControl, {
    color: color,
    origin: origin,
    zoom: zoom,
    onZoom: onZoom,
    onDraft: onDraft,
    row: true
  }), stacked && !committed && /*#__PURE__*/React.createElement("div", {
    className: pinned ? undefined : 'shade-bar',
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#fff',
      ...(pinned ? {
        padding: '10px 12px',
        border: '1px solid var(--border)',
        borderRadius: 16,
        boxShadow: '0 4px 18px rgba(42,26,20,0.16)'
      } : {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 90,
        padding: '12px 16px calc(12px + env(safe-area-inset-bottom))',
        borderTop: '1px solid var(--border)',
        boxShadow: '0 -4px 16px rgba(42,26,20,0.10)'
      })
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      width: 44,
      height: 44,
      borderRadius: 10,
      overflow: 'hidden',
      boxShadow: '0 0 0 1px var(--border)'
    }
  }, moved && !summary.noMatch && /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: before.hex
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: color.hex
    }
  }), summary.noMatch && /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: summary.nearHex
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.name,
      lineHeight: 1.1,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, color.name), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, summary.noMatch ? 'No close matches · nearest on right' : summary.text)), !summary.loading && /*#__PURE__*/React.createElement("button", {
    id: "shade-bar-cta",
    type: "button",
    onClick: summary.noMatch ? onJump : onCommit,
    style: {
      ...EXPLORER_CTA,
      flex: 'none',
      minHeight: 44,
      padding: '0 18px',
      letterSpacing: '0.06em'
    }
  }, summary.noMatch ? 'Jump to nearest' : `See ${summary.n}`)));
}

// The search box at the top of the chart: a lipstick's name or a hex code, with a camera button for a
// photo. Tapped while empty, it offers a photo, My Favorites and the most looked-up lipsticks. A pick
// moves the dot to that color and opens its matches (onHex, as a typed hex code did); the box then holds
// the pick as a tag, with the lipstick's hex code under it, until the dot moves.
// (#bc4262, the most-used chart color in shared links, replaced #bb4a4b, whose name "Vivid rose-brown" read as brick)
const CHART_OFTEN_HEX = ['#b97c83', '#8f505b', '#872234', '#bc4262', '#c91842'];
const SEARCH_ICON = /*#__PURE__*/React.createElement("svg", {
  "aria-hidden": "true",
  width: "18",
  height: "18",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "2",
  strokeLinecap: "round"
}, /*#__PURE__*/React.createElement("circle", {
  cx: "11",
  cy: "11",
  r: "7"
}), /*#__PURE__*/React.createElement("path", {
  d: "M20 20l-3.5-3.5"
}));
// A magnifying glass, so the photo's zoom isn't taken for the circle's size or a slot's "add" +
const zoomIcon = plus => /*#__PURE__*/React.createElement("svg", {
  "aria-hidden": "true",
  width: "20",
  height: "20",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "2",
  strokeLinecap: "round",
  style: {
    display: 'block',
    margin: 'auto'
  }
}, /*#__PURE__*/React.createElement("circle", {
  cx: "10.5",
  cy: "10.5",
  r: "7"
}), /*#__PURE__*/React.createElement("path", {
  d: `M15.8 15.8 L21 21 M7.5 10.5 h6${plus ? ' M10.5 7.5 v6' : ''}`
}));
const CAMERA_ICON = /*#__PURE__*/React.createElement("svg", {
  "aria-hidden": "true",
  width: "20",
  height: "20",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.8",
  strokeLinejoin: "round"
}, /*#__PURE__*/React.createElement("path", {
  d: "M4 8h3l2-3h6l2 3h3v11H4z"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "12",
  cy: "13",
  r: "3.5"
}));
const dotHexOf = hex => draftColor(draftFromLab(hexToLab(hex))).hex;
let chartSearchIndex = null;
function ChartSearch({
  stacked,
  linkHex,
  wishlist,
  colorHex,
  dataReady,
  onHex,
  onPhotoMatch,
  onKeepPhoto,
  onRemovePhoto
}) {
  const TYPE = EXPLORER_TYPE;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState(() => linkHex ? {
    hex: linkHex,
    dotHex: dotHexOf(linkHex),
    name: linkHex.toUpperCase()
  } : null);
  const [photoOpen, setPhotoOpen] = useState(false);
  // The photo color just saved to My Favorites, { id, hex, existed }. Its line stays when the dot moves (unlike the
  // tag), so the map doesn't shift mid-drag
  const [kept, setKept] = useState(null);
  const [copied, setCopied] = useState(false);
  const boxRef = React.useRef(null),
    inputRef = React.useRef(null);

  // The tag goes once the dot leaves the picked color
  useEffect(() => {
    if (tag && colorHex !== tag.dotHex) setTag(null);
  }, [colorHex]);
  useEffect(() => {
    if (!open) return;
    const away = e => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  if (!chartSearchIndex && dataReady && (open || q)) chartSearchIndex = shadeSearchIndex(REAL_PRODUCTS);
  const idx = dataReady ? chartSearchIndex : null;
  const text = q.trim();
  const typedHex = /^#/.test(text) || text.length === 6 ? parseHex(text) : null;
  const found = idx && text.length >= 2 && !text.startsWith('#') ? findShades(text, idx, matchBrands(text, idx)) : null;
  const hits = (found?.list || []).slice(0, 8);
  const favs = wishlist.filter(p => p.hex).slice(-6).reverse();
  // Colors most often typed or looked at closely on the chart (from GA)
  const popular = React.useMemo(() => CHART_OFTEN_HEX.map(hex => ({
    hex,
    name: describeColor(...hexToLab(hex))
  })), []);
  function openPanel() {
    if (!open) trackExplore('search_open', {}, true);
    setOpen(true);
    // Phones: bring the box to the top so the list under it has the screen
    if (stacked && boxRef.current) {
      const top = boxRef.current.getBoundingClientRect().top + window.scrollY - 12;
      setTimeout(() => window.scrollTo({
        top,
        behavior: 'smooth'
      }), 50);
    }
  }
  function pick(hex, info, source) {
    trackExplore('search_pick', {
      source,
      hex
    });
    setTag({
      ...info,
      hex,
      dotHex: dotHexOf(hex)
    });
    setQ('');
    setOpen(false);
    setCopied(false);
    setKept(null);
    inputRef.current?.blur();
    onHex(hex);
  }
  const pickProduct = (p, source) => pick(p.hex, {
    name: `${brandName(p.brand)} ${titleCase(p.shade)}`,
    sub: titleCase(p.product || ''),
    lipstick: true
  }, source);
  const pickFav = p => p.photo ? pick(p.hex, {
    name: p.shade,
    sub: 'From a photo'
  }, 'favorite') : pickProduct(p, 'favorite');
  function clearTag() {
    setTag(null);
    setQ('');
    openPanel();
    setTimeout(() => inputRef.current?.focus(), 0);
  }
  function copyHex() {
    navigator.clipboard?.writeText(tag.hex.toUpperCase()).then(() => setCopied(true)).catch(() => {});
    trackExplore('copy_hex', {
      hex: tag.hex
    });
  }
  const eyebrow = {
    fontSize: TYPE.eyebrow,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    fontWeight: 500,
    color: 'var(--espresso-mid)',
    padding: '12px 14px 4px'
  };
  const row = {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 52,
    padding: '6px 14px',
    border: 'none',
    background: 'none',
    textAlign: 'left',
    fontFamily: 'Hanken Grotesk',
    color: 'var(--espresso)',
    cursor: 'pointer'
  };
  const swatch = (hex, s) => /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 'none',
      width: s,
      height: s,
      borderRadius: '50%',
      background: hex,
      boxShadow: 'inset 0 0 0 1px rgba(42,26,20,0.08)'
    }
  });
  const lines = (top, bottom, strong) => /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 15,
      fontWeight: strong ? 500 : 400,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, top), bottom && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-muted)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, bottom));
  const hexNote = h => /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 'none',
      fontSize: 12,
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, h.toUpperCase()));
  return /*#__PURE__*/React.createElement("div", {
    ref: boxRef,
    style: {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    },
    onKeyDown: e => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "chart-search",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      minHeight: 52,
      padding: '4px 6px 4px 14px',
      borderRadius: 14,
      background: '#fff',
      border: `1.5px solid ${open ? 'var(--espresso)' : 'var(--border)'}`,
      boxShadow: open ? '0 0 0 3px rgba(42,26,20,0.12)' : 'none'
    }
  }, tag && !open ? /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      minWidth: 0,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      minHeight: 36,
      padding: '0 2px 0 4px',
      marginLeft: -8,
      borderRadius: 10,
      background: 'var(--cream-dark)'
    }
  }, swatch(tag.hex, 28), /*#__PURE__*/React.createElement("span", {
    style: {
      minWidth: 0,
      fontSize: 14,
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, tag.name), tag.sub && /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 400,
      color: 'var(--espresso-mid)'
    }
  }, " \xB7 ", /*#__PURE__*/React.createElement(NoTr, null, tag.sub))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: clearTag,
    "aria-label": "Clear and search again",
    style: {
      flex: 'none',
      width: 36,
      height: 36,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      color: 'var(--espresso-mid)',
      fontSize: 18
    }
  }, "\xD7")), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      alignSelf: 'stretch',
      cursor: 'text'
    },
    onClick: clearTag
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--espresso-mid)',
      display: 'flex'
    }
  }, SEARCH_ICON), /*#__PURE__*/React.createElement("input", {
    ref: inputRef,
    value: q,
    onChange: e => {
      setQ(e.target.value);
      if (!open) openPanel();
    },
    onFocus: openPanel,
    onPaste: e => {
      const h = parseHex(e.clipboardData?.getData('text'));
      if (h) {
        e.preventDefault();
        pick(h, {
          name: h.toUpperCase()
        }, 'hex_pasted');
      }
    },
    onKeyDown: e => {
      if (e.key !== 'Enter') return;
      if (typedHex) pick(typedHex, {
        name: typedHex.toUpperCase()
      }, 'hex_typed');else if (hits[0]) pickProduct(hits[0], 'lipstick');
    },
    placeholder: "Lipstick name or #hex",
    "aria-label": "Search a lipstick or enter a hex code",
    autoComplete: "off",
    spellCheck: false,
    style: {
      flex: 1,
      minWidth: 0,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.input,
      color: 'var(--espresso)'
    }
  }), q && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setQ('');
      inputRef.current?.focus();
    },
    "aria-label": "Clear search",
    style: {
      flex: 'none',
      width: 32,
      height: 32,
      border: 'none',
      borderRadius: '50%',
      background: 'var(--cream-dark)',
      cursor: 'pointer',
      color: 'var(--espresso-mid)'
    }
  }, "\xD7")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      trackExplore('search_photo');
      setOpen(false);
      setPhotoOpen(true);
    },
    "aria-label": "Use a photo",
    style: {
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      height: 40,
      minWidth: 40,
      justifyContent: 'center',
      padding: stacked ? 0 : '0 12px',
      border: 'none',
      borderRadius: 10,
      background: 'var(--cream-dark)',
      color: 'var(--espresso)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      fontWeight: 500
    }
  }, CAMERA_ICON, !stacked && 'Photo')), tag && tag.lipstick && !open && /*#__PURE__*/React.createElement("p", {
    style: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '4px 10px',
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(NoTr, null, tag.name), " is ", /*#__PURE__*/React.createElement("strong", {
    style: {
      fontWeight: 600,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, tag.hex.toUpperCase()))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: copyHex,
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.link,
      fontWeight: 500,
      padding: '4px 10px',
      borderRadius: 20,
      border: '1px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer'
    }
  }, copied ? 'Copied' : 'Copy hex')), kept && wishlist.some(p => p.brand === kept.id) && /*#__PURE__*/React.createElement("p", {
    role: "status",
    style: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '0 12px',
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("strong", {
    style: {
      fontWeight: 600,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, kept.hex.toUpperCase())), " ", kept.existed ? 'is in My Favorites' : 'saved in My Favorites'), !kept.existed && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      onRemovePhoto(kept.id);
      setKept(null);
    },
    "aria-label": `Remove ${kept.hex.toUpperCase()} from My Favorites`,
    style: {
      minHeight: stacked ? 44 : 32,
      padding: '0 4px',
      border: 'none',
      background: 'none',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      fontWeight: 600,
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      color: 'var(--blush-deep)',
      cursor: 'pointer'
    }
  }, "Remove")), open && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 58,
      left: 0,
      right: 0,
      zIndex: 80,
      background: '#fff',
      border: '1px solid var(--border)',
      borderRadius: 14,
      boxShadow: '0 14px 34px rgba(42,26,20,0.16)',
      maxHeight: stacked ? '62vh' : 460,
      overflowY: 'auto',
      padding: '4px 0 8px'
    }
  }, typedHex && /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: row,
    onClick: () => pick(typedHex, {
      name: typedHex.toUpperCase()
    }, 'hex_typed')
  }, swatch(typedHex, 36), lines(/*#__PURE__*/React.createElement(React.Fragment, null, "Show ", /*#__PURE__*/React.createElement(NoTr, null, typedHex.toUpperCase()), " on the chart"), null, true)), !text && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      ...row,
      borderBottom: '1px solid var(--border)'
    },
    onClick: () => {
      trackExplore('search_photo');
      setOpen(false);
      setPhotoOpen(true);
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 'none',
      width: 36,
      height: 36,
      borderRadius: 10,
      background: 'var(--cream-dark)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, CAMERA_ICON), lines('Use a photo', 'Get the color of a swatch or a product', true)), favs.length > 0 && /*#__PURE__*/React.createElement("p", {
    style: eyebrow
  }, "From My Favorites"), favs.map((p, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    style: row,
    onClick: () => pickFav(p)
  }, swatch(p.hex, 32), lines(/*#__PURE__*/React.createElement(NoTr, null, favShade(p)), p.photo ? favBrand(p) : /*#__PURE__*/React.createElement(NoTr, null, favBrand(p)), true), hexNote(p.hex))), popular.length > 0 && /*#__PURE__*/React.createElement("p", {
    style: eyebrow
  }, "Often looked up"), popular.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      padding: '4px 14px 6px'
    }
  }, popular.map((p, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    onClick: () => pick(p.hex, {
      name: p.name,
      sub: p.hex.toUpperCase()
    }, 'popular'),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      minHeight: stacked ? 40 : 34,
      padding: '0 12px 0 6px',
      borderRadius: 20,
      border: '1px solid var(--border)',
      background: '#fff',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      color: 'var(--espresso)',
      cursor: 'pointer'
    }
  }, swatch(p.hex, 22), p.name))), /*#__PURE__*/React.createElement("p", {
    style: {
      padding: '10px 14px 4px',
      fontSize: TYPE.caption,
      lineHeight: 1.45,
      color: 'var(--text-muted)'
    }
  }, "A hex code is a color written as # and six letters or numbers, like #B96D70.")), text && !typedHex && !idx && /*#__PURE__*/React.createElement("p", {
    style: {
      padding: '12px 14px',
      fontSize: TYPE.body,
      color: 'var(--text-muted)'
    }
  }, "Loading lipsticks\u2026"), hits.length > 0 && /*#__PURE__*/React.createElement("p", {
    style: eyebrow
  }, "Lipsticks"), hits.map((p, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    style: row,
    onClick: () => pickProduct(p, 'lipstick')
  }, swatch(p.hex, 36), lines(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand)), " ", /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product || '')), p.finish ? ` · ${p.finish}` : ''), true), hexNote(p.hex))), idx && text.length >= 3 && !typedHex && !hits.length && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '12px 14px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: TYPE.body,
      color: 'var(--espresso)'
    }
  }, `No lipstick matches "${text}". It may not be in the catalogue.`), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      trackExplore('search_photo', {
        from: 'no_results'
      });
      setOpen(false);
      setPhotoOpen(true);
    },
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      minHeight: 40,
      padding: '0 12px',
      border: '1px solid var(--border)',
      borderRadius: 20,
      background: '#fff',
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      color: 'var(--espresso)',
      cursor: 'pointer'
    }
  }, CAMERA_ICON, "Use a photo of it instead"))), photoOpen && /*#__PURE__*/React.createElement(ChartPhotoDialog, {
    onClose: () => setPhotoOpen(false),
    onPhotoMatch: src => {
      setPhotoOpen(false);
      onPhotoMatch(src);
    },
    onUse: hex => {
      setPhotoOpen(false);
      pick(hex, {
        name: 'Your photo',
        sub: hex.toUpperCase()
      }, 'photo');
      setKept(onKeepPhoto(hex));
    }
  }));
}

// The camera button's card, for reading one color off a swatch or a product and putting it on the chart. It opens on
// two pictures, a swatch or lips. Both open the file picker; a photo of lips then opens in Photo match
const SWATCH_PICTURE = /*#__PURE__*/React.createElement("svg", {
  "aria-hidden": "true",
  viewBox: "0 0 220 150",
  width: "100%",
  height: "150"
}, [[20, '#A3172E', '#7E0F22', '#C8485B'], [82, '#BC6567', '#9C4C50', '#D99294'], [144, '#7D2349', '#5C1634', '#A34C70']].map(([x, color, dark, light]) => /*#__PURE__*/React.createElement("g", {
  key: x,
  transform: `translate(${x} 18) scale(.6)`,
  fill: "none",
  strokeLinecap: "round"
}, /*#__PURE__*/React.createElement("path", {
  d: "M12 8 C30 -4 58 2 74 6 C88 10 84 34 82 60 C80 96 88 132 80 170 C76 192 60 188 44 192 C26 196 8 190 8 168 C6 132 14 98 8 62 C5 40 0 18 12 8 Z",
  fill: color
}), /*#__PURE__*/React.createElement("path", {
  d: "M24 14 C20 60 28 120 20 180 M40 10 C38 70 44 130 38 188",
  stroke: dark,
  strokeWidth: "5",
  opacity: ".55"
}), /*#__PURE__*/React.createElement("path", {
  d: "M60 14 C66 60 56 120 64 176",
  stroke: light,
  strokeWidth: "7",
  opacity: ".6"
}))));
const LIPS_PICTURE = /*#__PURE__*/React.createElement("svg", {
  "aria-hidden": "true",
  viewBox: "34 110 298 180",
  width: "84%",
  height: "150"
}, /*#__PURE__*/React.createElement("path", {
  d: "M54 192 C98 164 138 136 163 138 C174 139 178 147 183 147 C188 147 192 139 203 138 C228 136 268 164 312 192 C262 188 216 195 183 196 C150 195 104 188 54 192 Z",
  fill: "#8A2A3E"
}), /*#__PURE__*/React.createElement("path", {
  d: "M54 192 C104 190 150 200 183 200 C216 200 262 190 312 192 C280 244 232 268 183 268 C134 268 86 244 54 192 Z",
  fill: "#B5485D"
}), /*#__PURE__*/React.createElement("path", {
  d: "M54 192 C104 188 150 197 183 198 C216 197 262 188 312 192 C262 192 216 203 183 203 C150 203 104 192 54 192 Z",
  fill: "#3F0F1B"
}), /*#__PURE__*/React.createElement("path", {
  d: "M128 236 C146 246 168 249 190 246 C174 258 142 254 128 236 Z",
  fill: "#F6C9CF"
}));
function ChartPhotoDialog({
  onClose,
  onUse,
  onPhotoMatch
}) {
  const [hex, setHex] = useState(null);
  const [src, setSrc] = useState(null);
  const dialogRef = useDialog(onClose);
  useBackToClose(onClose);
  return /*#__PURE__*/React.createElement("div", {
    className: "chart-photo-dialog",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "chart-photo-title",
    onClick: e => {
      if (e.target === e.currentTarget) onClose();
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: dialogRef,
    tabIndex: -1,
    className: `chart-photo-panel chart-photo-card${src ? ' has-photo' : ''}`
  }, !src && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h2", {
    id: "chart-photo-title",
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 24,
      lineHeight: 1.2,
      color: 'var(--espresso)'
    }
  }, "Choose a photo of"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "Close",
    style: {
      flex: 'none',
      width: 44,
      height: 44,
      borderRadius: '50%',
      border: 'none',
      background: 'var(--cream-dark)',
      color: 'var(--espresso)',
      fontSize: 20,
      cursor: 'pointer'
    }
  }, "\xD7")), /*#__PURE__*/React.createElement(PhotoPicker, {
    samples: [hex && {
      hex
    }],
    onSample: (_, c) => setHex(c),
    onClear: () => setHex(null),
    onPhoto: setSrc,
    panel: {
      onUse,
      onPhotoMatch,
      onClose
    }
  })));
}

// The Hex row under Start from (opened by its "Hex code" chip). Show, Enter or pasting a full code
// moves the dot to that color and opens its matches straight away.
function parseHex(text) {
  let s = (text || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map(c => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toLowerCase() : null;
}
function ShadeHexForm({
  id,
  initial,
  autoFocus,
  stacked,
  onSubmit
}) {
  const TYPE = EXPLORER_TYPE;
  const [hexText, setHexText] = useState(initial ? initial.toUpperCase() : '');
  const [hexBad, setHexBad] = useState(false);
  function go(hex, how) {
    setHexBad(false);
    trackExplore(how, {
      hex
    });
    onSubmit(hex);
  }
  function submitHex(e) {
    e.preventDefault();
    const hex = parseHex(hexText);
    if (!hex) return setHexBad(true);
    go(hex, 'hex_typed');
  }
  function pasteHex(e) {
    const hex = parseHex(e.clipboardData?.getData('text'));
    if (!hex) return;
    e.preventDefault();
    setHexText(hex.toUpperCase());
    go(hex, 'hex_pasted');
  }
  return /*#__PURE__*/React.createElement("form", {
    onSubmit: submitHex,
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("input", {
    id: id,
    value: hexText,
    onChange: e => {
      setHexText(e.target.value);
      setHexBad(false);
    },
    onPaste: pasteHex,
    autoFocus: autoFocus,
    "aria-label": "Hex code",
    placeholder: "#B5252C",
    maxLength: 7,
    spellCheck: false,
    autoComplete: "off",
    style: {
      flex: 1,
      minWidth: 0,
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.input,
      minHeight: stacked ? 44 : 36,
      padding: '6px 14px',
      borderRadius: 20,
      border: `1.5px solid ${hexBad ? 'var(--blush-deep)' : 'var(--espresso)'}`,
      background: '#fff',
      color: 'var(--espresso)',
      letterSpacing: '0.04em'
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      padding: '6px 18px',
      borderRadius: 20,
      minHeight: stacked ? 44 : 36,
      border: 'none',
      background: 'var(--espresso)',
      color: 'var(--cream)',
      cursor: 'pointer'
    }
  }, "Show")), hexBad && /*#__PURE__*/React.createElement("p", {
    role: "alert",
    style: {
      fontSize: TYPE.body,
      color: 'var(--blush-deep)'
    }
  }, "Use six characters, like #B5252C."));
}

// "Explore nearby shades" zooms the map in on the pick (and back out). After picking in the
// close-up, "Return to #…" goes back to the color chosen before zooming. On the card on desktop,
// under the map when the columns stack.
function ShadeZoomControl({
  color,
  origin,
  zoom,
  onZoom,
  onDraft,
  row,
  wide
}) {
  const TYPE = EXPLORER_TYPE,
    back = origin && draftColor(origin);
  return /*#__PURE__*/React.createElement("div", {
    style: wide
    // On the card once there are two colors to describe: one line across, under both
    ? {
      flex: 1,
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10
    } : {
      flex: 'none',
      display: 'flex',
      flexDirection: 'column',
      alignItems: row ? 'center' : 'flex-end',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-pressed": !!zoom,
    onClick: () => {
      trackExplore(zoom ? 'zoom_out' : 'zoom_in');
      onZoom(zoom ? null : {
        a: color.a,
        b: color.b
      });
    },
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.link,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      minHeight: row ? 44 : 0,
      padding: '10px 18px',
      borderRadius: 40,
      border: '1.5px solid var(--espresso)',
      background: zoom ? 'var(--espresso)' : '#fff',
      color: zoom ? 'var(--cream)' : 'var(--espresso)',
      cursor: 'pointer'
    }
  }, zoom ? 'Show full map' : 'Explore nearby shades'), back && back.hex !== color.hex && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      trackExplore('return_to_origin');
      onDraft(origin);
    },
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.link,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      minHeight: row ? 44 : 0,
      padding: 0,
      border: 'none',
      background: 'none',
      color: 'var(--espresso)',
      cursor: 'pointer',
      textDecoration: 'underline',
      textUnderlineOffset: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 16,
      height: 16,
      borderRadius: 5,
      background: back.hex,
      boxShadow: '0 0 0 1px var(--border)'
    }
  }), "Return to ", /*#__PURE__*/React.createElement(NoTr, null, back.hex.toUpperCase())));
}

// Desktop: the current pick, beside the map. Its matches appear right under it once asked for.
function ShadeCard({
  color,
  origin,
  zoom,
  onZoom,
  info,
  committed,
  onCommit,
  onJump,
  onDraft,
  depth
}) {
  const TYPE = EXPLORER_TYPE,
    summary = shadeSummary(info);
  const before = origin && draftColor(origin),
    moved = !!before && before.hex !== color.hex;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      background: '#fff',
      border: '1px solid var(--border)',
      borderRadius: 20,
      padding: 24,
      boxShadow: '0 2px 12px var(--shadow)',
      display: 'flex',
      flexDirection: 'column',
      gap: 18
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      height: 160,
      borderRadius: 12,
      overflow: 'hidden'
    }
  }, moved && /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: before.hex
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: color.hex
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      inset: 0,
      boxShadow: 'inset 0 -2px 6px rgba(0,0,0,0.15)',
      pointerEvents: 'none'
    }
  })), moved && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      paddingTop: 6
    }
  }, [['Your first pick', before], ['Now', color]].map(([label, c]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      paddingRight: 12
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: TYPE.eyebrow,
      fontWeight: 500,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color: 'var(--espresso-mid)'
    }
  }, label), /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.name,
      lineHeight: 1.15
    }
  }, c.name), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)',
      letterSpacing: '0.04em'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, c.hex.toUpperCase())))))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 16
    }
  }, !moved && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 160px',
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.title,
      lineHeight: 1.1
    }
  }, color.name), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)',
      letterSpacing: '0.04em'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, color.hex.toUpperCase()))), /*#__PURE__*/React.createElement(ShadeZoomControl, {
    color: color,
    origin: origin,
    zoom: zoom,
    onZoom: onZoom,
    onDraft: onDraft,
    wide: moved
  })), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: TYPE.caption,
      lineHeight: 1.4,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-block',
      padding: '3px 10px',
      borderRadius: 20,
      background: 'var(--cream-dark)'
    }
  }, summary.text), depth && !summary.noMatch && !summary.loading && depth.steps.map(s => /*#__PURE__*/React.createElement(React.Fragment, {
    key: s.side
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, " \xB7 "), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => depth.onShowBar(s.side),
    title: "Use the Lighter / Deeper bar to see them",
    style: {
      font: 'inherit',
      color: 'inherit',
      padding: 0,
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      textDecoration: 'underline',
      textUnderlineOffset: 3
    }
  }, `${s.count.toLocaleString('en-US')} a step ${s.side}`)))), summary.noMatch && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      height: 48,
      borderRadius: 10,
      overflow: 'hidden',
      boxShadow: '0 0 0 1px var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: color.hex
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      background: summary.nearHex
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      fontSize: TYPE.body,
      color: 'var(--espresso-mid)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, "Your pick"), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, "Nearest lipstick"))), !summary.loading && (summary.noMatch || !committed) && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: summary.noMatch ? onJump : onCommit,
    onMouseEnter: e => {
      e.currentTarget.style.background = 'var(--espresso-mid)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'var(--espresso)';
    },
    style: {
      ...EXPLORER_CTA,
      width: '100%',
      padding: '15px 28px'
    }
  }, summary.noMatch ? 'Jump to the nearest lipstick' : summary.cta));
}

// The results for the pick. Stacked layout: a sheet over the bottom of the screen (`.shade-sheet` in
// index.html) with the map still in use above it. Scrolling the results raises it over the map (`tall`), once;
// back at the top of the list, a tap on the handle or a swipe down on the header lowers it. From its low
// height, swipe the header down, press × or Escape to close. The filters open as a panel over the raised sheet.
// On desktop the header is hidden and the results sit under the card.
const SHEET_MOVE_MS = 280; // the height transition in index.html
function ShadeSheet({
  color,
  info,
  pinned,
  pending,
  depth,
  onClose,
  children
}) {
  const TYPE = EXPLORER_TYPE,
    summary = shadeSummary(info);
  const [dy, setDy] = useState(0);
  const [tall, setTall] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [count, setCount] = useState(null);
  const [button, setButton] = useState(null),
    [panel, setPanel] = useState(null);
  const drag = React.useRef(null),
    body = React.useRef(null),
    closeBtn = React.useRef(null);
  // Scroll events the height change itself causes don't move the sheet again
  const still = React.useRef(0);
  const [isSheet, setIsSheet] = useState(() => window.innerWidth <= 900);
  useEffect(() => {
    const onResize = () => setIsSheet(window.innerWidth <= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useBackToClose(onClose, isSheet);
  useEffect(() => {
    if (window.innerWidth <= 900) closeBtn.current?.focus({
      preventScroll: true
    });
  }, []);
  const resize = up => {
    still.current = performance.now() + SHEET_MOVE_MS + 120;
    setTall(up);
  };
  const openFilters = React.useCallback(open => {
    still.current = performance.now() + SHEET_MOVE_MS + 120;
    setFiltersOpen(open);
    if (!open) setTimeout(() => button?.querySelector('button')?.focus({
      preventScroll: true
    }), 0);
  }, [button]);
  const onScroll = e => {
    const el = e.currentTarget;
    if (!isSheet || e.target !== el || performance.now() < still.current) return;
    if (!tall && el.scrollTop > 8) resize(true);
    // A list short enough to fit the raised sheet is always at its top, so only the header lowers it then
    else if (tall && el.scrollTop <= 0 && el.scrollHeight > el.clientHeight + 1) resize(false);
  };
  const lower = () => {
    if (body.current) body.current.scrollTop = 0;
    resize(false);
  };
  const endDrag = e => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (e.type === 'pointerup' && d.grab && Math.abs(e.clientY - d.y) < 6) {
      if (tall) lower();else resize(true);
    } else if (dy > (tall ? 40 : 80)) {
      if (tall) lower();else {
        onClose();
        return;
      }
    }
    setDy(0);
  };
  // The line under the header with how many results a step lighter and deeper have (depth, chartDepthSteps).
  // The depth bar is behind the sheet, so a tap lowers the sheet and brings the bar into view above it to glow.
  const showBar = () => {
    const wait = tall ? SHEET_MOVE_MS + 40 : 0;
    if (tall) lower();
    setTimeout(() => depth.onShowBar('both', 'phone', document.querySelector('.shade-sheet')?.getBoundingClientRect().top ?? window.innerHeight), wait);
  };
  useEffect(() => {
    if (isSheet && depth) window.gtag?.('event', 'chart_depth_more', {
      action: 'seen',
      layout: 'phone'
    });
  }, [isSheet, !!depth, color.hex]);
  const context = React.useMemo(() => isSheet ? {
    button,
    panel,
    setCount,
    filtersOpen,
    setFiltersOpen: openFilters
  } : null, [isSheet, button, panel, filtersOpen, openFilters]);
  return /*#__PURE__*/React.createElement("section", {
    className: `shade-sheet${pinned ? ' tray-open' : ''}${tall || filtersOpen ? ' tall' : ''}`,
    role: "region",
    "aria-labelledby": "shade-sheet-title",
    onKeyDown: e => {
      if (e.key === 'Escape' && !e.defaultPrevented && isSheet) {
        e.preventDefault();
        onClose();
      }
    },
    style: {
      transform: dy ? `translateY(${dy}px)` : undefined,
      // desktop: results for the last color stay, faded, until the moved dot's results replace them; the fade
      // waits 0.2s so a click, whose results come at once, doesn't flash it
      transition: drag.current ? 'none' : isSheet ? undefined : `opacity ${pending ? '0.15s ease 0.2s' : '0.1s ease'}`,
      opacity: pending && !isSheet ? 0.45 : undefined
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "shade-sheet-head",
    onPointerDown: e => {
      const grab = !!e.target.closest('.shade-sheet-grab');
      if (!grab && e.target.closest('button')) return;
      drag.current = {
        y: e.clientY,
        grab
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: e => {
      if (!drag.current) return;
      const d = e.clientY - drag.current.y;
      if (!tall && d < -24) {
        drag.current = null;
        setDy(0);
        resize(true);
      } else setDy(Math.max(0, d));
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "shade-sheet-grab",
    "aria-label": tall ? 'Show the map' : 'Show more results',
    onClick: e => {
      if (e.detail === 0) {
        if (tall) lower();else resize(true);
      }
    }
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 30,
      height: 30,
      borderRadius: 8,
      flex: 'none',
      background: color.hex,
      boxShadow: 'inset 0 -2px 4px rgba(0,0,0,0.12)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 1
    }
  }, /*#__PURE__*/React.createElement("h2", {
    id: "shade-sheet-title",
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      lineHeight: 1.15,
      fontSize: color.name.length > 17 ? TYPE.input : TYPE.name,
      // the longest ("Deep muted warm berry") still fit beside Filters
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, color.name), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: TYPE.body,
      lineHeight: 1.3,
      color: 'var(--espresso)',
      whiteSpace: 'nowrap',
      alignSelf: 'flex-start',
      marginTop: 2,
      padding: '2px 10px',
      borderRadius: 20,
      background: 'var(--cream-dark)'
    }
  }, !count ? summary.text : count.n !== count.of ? `${count.n} of ${count.of} results` : `${count.n} ${count.n === 1 ? 'result' : 'results'}`)), /*#__PURE__*/React.createElement("span", {
    ref: setButton,
    style: {
      flex: 'none',
      display: 'flex'
    }
  }), /*#__PURE__*/React.createElement("button", {
    ref: closeBtn,
    type: "button",
    "aria-label": "Close results",
    onClick: onClose,
    style: sheetIcon
  }, "\xD7")), depth && /*#__PURE__*/React.createElement("p", {
    className: "shade-sheet-note"
  }, `${depth.steps.map(s => `${s.count.toLocaleString('en-US')} ${s.side}`).join(' and ')} on the `, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: showBar
  }, "Lighter / Deeper bar")), /*#__PURE__*/React.createElement("div", {
    ref: body,
    className: "shade-sheet-body",
    onScroll: onScroll
  }, /*#__PURE__*/React.createElement(SheetContext.Provider, {
    value: context
  }, children)), /*#__PURE__*/React.createElement("div", {
    ref: setPanel,
    style: {
      display: 'contents'
    }
  }));
}

// ── Dupe Finder ──────────────────────────────────────────────────────────────
// The search itself (shadeSearchIndex, matchBrands, findShades, nearShades,
// normShade, wordsHit) is in search-utils.js, shared with the red guide.

// Quick-start options shown under the dupe search for anyone who
// doesn't have a specific lipstick in mind yet. Picking one opens the results
// filtered to lipsticks that can stand in for it: bullets, liquids and stains,
// in its finish or a similar one ("Unlisted" too, since not every product has one).
// product picks one line when a shade is sold in several.
const POPULAR_DUPE_PICKS = [
// Most picked first (picks from this list plus searches, December 2026)
{
  brand: 'charlotte tilbury',
  shade: 'pillow talk',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Matte', 'Semi-Matte', 'Unlisted']
}, {
  brand: 'mac cosmetics',
  shade: 'ruby woo',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Matte', 'Semi-Matte', 'Unlisted']
},
// Black Honey is a sheer wash of color: tinted balms and oils, any finish
{
  brand: 'clinique',
  shade: 'black honey',
  formats: ['Lip Balm & Care', 'Lip Oil']
}, {
  brand: 'dior',
  shade: '422 rose des vents',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Cream', 'Satin', 'Unlisted']
}, {
  brand: 'chanel',
  shade: '49 ever red',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Satin', 'Cream', 'Semi-Matte', 'Unlisted']
}, {
  brand: 'pat mcgrath labs',
  shade: 'elson 4',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Matte', 'Semi-Matte', 'Unlisted']
}, {
  brand: 'chanel',
  shade: '99 pirate',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Satin', 'Cream', 'Semi-Matte', 'Unlisted']
}, {
  brand: 'mac cosmetics',
  shade: 'paramount',
  product: 'm·a·cximal sleek satin lipstick',
  formats: ['Bullet Lipstick', 'Liquid Lipstick', 'Lip Stain & Tint'],
  finishes: ['Satin', 'Cream', 'Unlisted']
}];
function DupeFinder({
  product,
  onSelect,
  onUsePhoto,
  onUseWheel,
  wishlist,
  toggleWishlist,
  onNearby
}) {
  const [brand, setBrand] = useState(product?.brand ?? null);
  const [brandQuery, setBrandQuery] = useState('');
  // A product set from outside (e.g. a shared dupe link) opens its brand too
  useEffect(() => {
    if (product) setBrand(product.brand);
  }, [product]);
  const [shadeQuery, setShadeQuery] = useState('');
  const touchStartY = React.useRef(0);
  const brandNoResultFired = React.useRef(false);
  const shadeNoResultFired = React.useRef(new Set());
  const search = React.useMemo(() => shadeSearchIndex(REAL_PRODUCTS), []);
  const {
    brandKeys,
    brandCounts,
    shadeIndex
  } = search;
  const brandMatches = React.useMemo(() => matchBrands(brandQuery, search), [brandQuery, search]);

  // Shades offered from the brand box ("mac ruby woo", "pillow talk"); either
  // skips step 2. A brand found with no shade to match gives
  // { route: 'brand_only' } and an empty list, so the visitor is told the
  // brand is there and can browse it.
  const quickShades = React.useMemo(() => findShades(brandQuery, search, brandMatches), [brandQuery, search, brandMatches]);
  // Shades to list under the brand box, and a brand found with no shade to match
  const shadeHits = quickShades?.list.length ? quickShades : null;
  const missedShade = quickShades?.route === 'brand_only' ? quickShades : null;
  // Brands to list: those the search matches, and one typed with a shade it
  // doesn't make ("999 chanel")
  const brandRows = [...new Set([...brandMatches, ...(quickShades?.brands || [])])];
  // A color code pasted into the brand box ("#4e0707", "4e0707", "#f34"): offer
  // the color chart for it, since this box only searches names
  const typedHex = React.useMemo(() => {
    const m = brandQuery.trim().match(/^(#?)([0-9a-f]{6}|[0-9a-f]{3})$/i);
    if (!m || !m[1] && m[2].length === 3) return null;
    const h = m[2].toLowerCase();
    return h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  }, [brandQuery]);
  const chartHexUrl = typedHex ? `${MODE_PAGES.hex.path}?color=${typedHex}` : null;
  function openChartHex() {
    window.gtag?.('event', 'dupe_hex_to_chart', {
      hex: '#' + typedHex
    });
  }
  const shadeMatches = React.useMemo(() => {
    if (!brand) return [];
    // An empty box lists every shade of the brand, so it can be browsed
    const q = shadeQuery.trim().toLowerCase();
    const items = shadeIndex.filter(x => x.p.brand === brand);
    const list = items.filter(({
      p
    }) => !q || p.shade.toLowerCase().includes(q) || (p.product || '').toLowerCase().includes(q)).map(x => x.p);
    if (list.length || !q) return list.sort((a, b) => a.shade.localeCompare(b.shade));
    // The brand typed again in this box ("mac whirl", "bobbi brown blue"):
    // search what's left once the brand's words are dropped from the start or end
    // (with the spaces a search like "superstay190" is missing)
    const typed = normShade(spaceSearch(q, search));
    const all = typed.split(' ');
    const bk = brandKeys.find(x => x.b === brand);
    const isBrand = w => {
      const h = normSearch(w.join(' '));
      return !!bk && (h === bk.key || bk.heads.includes(h));
    };
    let rest = typed;
    for (let k = all.length - 1; k >= 1; k--) {
      if (isBrand(all.slice(0, k))) {
        rest = all.slice(k).join(' ');
        break;
      }
      if (isBrand(all.slice(all.length - k))) {
        rest = all.slice(0, all.length - k).join(' ');
        break;
      }
    }
    if (rest !== normShade(q)) {
      // the brand dropped, or spaces added
      const r = items.filter(x => x.key.includes(rest) || normShade(x.p.product).includes(rest)).map(x => x.p);
      if (r.length) return r.sort((a, b) => a.shade.localeCompare(b.shade));
    }
    // Words in another order ("naughty plum 045"), product line included
    const words = items.filter(x => wordsHit(rest, x.full)).map(x => x.p);
    if (words.length) return words.sort((a, b) => a.shade.localeCompare(b.shade));
    // Nothing matches as typed: shades of the brand a typo or two away
    const near = nearShades(normSearch(rest), items);
    if (near.length) return near;
    // Extra words ("creamy blue raspberry 5")
    return looseShades(rest.split(' '), items);
  }, [brand, shadeQuery, shadeIndex, brandKeys, search]);

  // Nothing in this brand: the search may name another brand ("mac" after
  // picking Bobbi Brown) or another brand's shade ("mac ruby woo"), so search
  // every brand and offer to switch
  const elsewhere = React.useMemo(() => {
    const q = shadeQuery.trim();
    if (!brand || shadeMatches.length || normSearch(q).length < 3) return null;
    const brands = matchBrands(q, search).filter(b => b !== brand).slice(0, 5);
    const found = findShades(q, search, brands);
    const shades = found?.list.length && (found.route === 'brand_shade' || !brands.length) ? found.list.filter(p => p.brand !== brand) : [];
    return brands.length || shades.length ? {
      brands,
      shades
    } : null;
  }, [brand, shadeQuery, shadeMatches.length, search]);
  function pickBrand(b) {
    window.gtag?.('event', 'dupe_brand_select', {
      brand: b
    });
    setBrand(b);
    setBrandQuery('');
    setShadeQuery('');
    onSelect(null);
  }
  function changeBrand() {
    setBrand(null);
    setBrandQuery('');
    setShadeQuery('');
    onSelect(null);
  }
  function pickShade(p) {
    window.gtag?.('event', 'dupe_shade_select', {
      brand: p.brand,
      shade: p.shade,
      hex: p.hex,
      route: 'brand'
    });
    onSelect(p);
  }
  function pickOtherShade(p) {
    window.gtag?.('event', 'dupe_shade_select', {
      brand: p.brand,
      shade: p.shade,
      hex: p.hex,
      route: 'other_brand'
    });
    setBrand(p.brand);
    setShadeQuery('');
    onSelect(p);
  }
  function pickQuickShade(p) {
    window.gtag?.('event', 'dupe_shade_select', {
      brand: p.brand,
      shade: p.shade,
      hex: p.hex,
      route: quickShades.route
    });
    setBrand(p.brand);
    setBrandQuery('');
    setShadeQuery('');
    onSelect(p);
  }
  const popularProducts = React.useMemo(() => POPULAR_DUPE_PICKS.map(pick => ({
    pick,
    p: REAL_PRODUCTS.find(p => p.brand.toLowerCase() === pick.brand && p.shade.toLowerCase() === pick.shade && (!pick.product || (p.product || '').toLowerCase() === pick.product))
  })).filter(x => x.p), []);
  function pickPopular({
    pick,
    p
  }) {
    window.gtag?.('event', 'dupe_popular_select', {
      brand: p.brand,
      shade: p.shade,
      hex: p.hex
    });
    setBrand(p.brand);
    setBrandQuery('');
    setShadeQuery('');
    onSelect(p, [...pick.formats.map(f => ['format', f]), ...(pick.finishes || []).map(f => ['finish', f])]);
  }

  // Fire no-results events after the user pauses typing (600ms debounce).
  // Guarded by a minimum length (skip early, still-typing fragments) and
  // deduped (fire at most once per session/brand) so retries and typos
  // don't inflate the metric with repeats of the same dead-end search.
  React.useEffect(() => {
    const q = brandQuery.trim().toLowerCase();
    if (q.length < 3 || brandMatches.length > 0 || shadeHits || typedHex || brandNoResultFired.current) return;
    const t = setTimeout(() => {
      brandNoResultFired.current = true;
      // `brand` is set when the brand was found but none of its shades matched
      window.gtag?.('event', 'dupe_brand_no_results', {
        query: q,
        ...(missedShade ? {
          brand: missedShade.brand
        } : {})
      });
    }, 600);
    return () => clearTimeout(t);
  }, [brandQuery, brandMatches.length, shadeHits, missedShade, typedHex]);
  React.useEffect(() => {
    const q = shadeQuery.trim().toLowerCase();
    if (q.length < 3 || shadeMatches.length > 0 || !brand || shadeNoResultFired.current.has(brand)) return;
    const t = setTimeout(() => {
      shadeNoResultFired.current.add(brand);
      window.gtag?.('event', 'dupe_shade_no_results', {
        brand,
        query: q,
        elsewhere: !!elsewhere
      });
    }, 600);
    return () => clearTimeout(t);
  }, [shadeQuery, shadeMatches.length, brand, elsewhere]);

  // Type scale for this panel — each size has one job. Don't add a one-off
  // size for a new label; pick the closest existing role instead.
  //   eyebrow  11px  uppercase micro-labels (step labels, section dividers)
  //   micro    11px  secondary meta riding alongside primary text (counts, finish tags)
  //   caption  14px  helper/hint sentences (sans, under inputs)
  //   link     12px  clickable CTA text ("match from a photo")
  //   body     13px  regular UI text (chips, list primary text)
  //   name     19px  picked shade name (serif)
  //   lede     24px  panel intro headline (serif)
  const TYPE = {
    eyebrow: 11,
    micro: 11,
    caption: 14,
    link: 12,
    body: 13,
    name: 19,
    lede: 24
  };
  const stepLabel = {
    fontFamily: 'Hanken Grotesk',
    fontSize: TYPE.eyebrow,
    color: 'var(--text-muted)',
    letterSpacing: '0.1em',
    textTransform: 'uppercase'
  };
  const inputWrap = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: '#fff',
    borderRadius: 14,
    border: '1.5px solid var(--border)',
    padding: '11px 14px',
    boxShadow: '0 2px 8px var(--shadow)'
  };
  const inputStyle = {
    flex: 1,
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontFamily: 'Hanken Grotesk',
    fontSize: 15,
    color: 'var(--espresso)',
    minWidth: 0
  };
  const clearBtn = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--text-muted)',
    fontSize: 16,
    lineHeight: 1,
    padding: '0 2px'
  };
  const suggestBox = {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    maxHeight: 260,
    overflowY: 'auto',
    background: '#fff',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: 6,
    boxShadow: '0 4px 16px var(--shadow)'
  };
  const chip = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '7px 8px 7px 14px',
    background: '#fff',
    borderRadius: 40,
    border: '1px solid var(--border)',
    boxShadow: '0 2px 8px var(--shadow)'
  };
  const chipX = {
    width: 20,
    height: 20,
    borderRadius: '50%',
    border: 'none',
    background: 'var(--cream-dark)',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontSize: 13,
    lineHeight: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  };
  const emptyNote = {
    fontSize: TYPE.body,
    color: 'var(--text-muted)',
    textAlign: 'center',
    padding: '8px 0'
  };
  const photoFallbackBtn = {
    marginTop: 6,
    fontFamily: 'Hanken Grotesk',
    fontSize: TYPE.link,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: 'var(--blush-deep)',
    background: 'transparent',
    border: '1px solid var(--blush-deep)',
    borderRadius: 20,
    padding: '6px 14px',
    cursor: 'pointer'
  };
  const hov = () => ({
    onMouseEnter: e => e.currentTarget.style.background = 'var(--cream)',
    onMouseLeave: e => e.currentTarget.style.background = 'transparent'
  });

  // The picked lipstick: what the back of a result card shows (MatchDetail), a heart, and its hex code as a
  // link to the color chart's close-up of the shades around it
  const liked = !!product && wishlist.some(x => x.brand === product.brand && x.shade === product.shade);
  const pickedFacts = product ? [['Finish', (product.finish || '').trim() || 'Unlisted'], ['Type', product.format], ['Price', product.price_tier || '$$']].filter(f => f[1]) : [];
  const pickedLabel = product && shadeLabel(product.hex);
  const pickedHeart = product && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => toggleWishlist(product),
    "aria-pressed": liked,
    "aria-label": `${liked ? 'Remove' : 'Save'} ${product.brand} ${product.shade} ${liked ? 'from' : 'to'} My Favorites`,
    title: liked ? 'Remove from My Favorites' : 'Save to My Favorites',
    className: "match-card-action",
    style: heartBtnStyle(liked)
  }, liked ? HEART : '♡');
  const nearbyHref = product && `${MODE_PAGES.hex.path}?color=${product.hex.slice(1).toLowerCase()}&view=nearby`;
  const pickedHex = product && /*#__PURE__*/React.createElement("a", {
    href: nearbyHref,
    title: "See nearby shades on the color chart",
    onClick: e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      window.gtag?.('event', 'dupe_nearby_chart', {
        brand: product.brand,
        shade: product.shade,
        hex: product.hex
      });
      onNearby(product.hex);
    },
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.link,
      letterSpacing: '0.04em',
      color: 'var(--espresso)',
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      textDecorationColor: 'var(--border)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, product.hex.toUpperCase()), " \xB7 See nearby shades");
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      maxWidth: 440,
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: '4px 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 2
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.lede,
      color: 'var(--espresso)',
      lineHeight: 1.2,
      textWrap: 'balance'
    }
  }, "Find a color match for a lipstick you like"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.caption,
      color: 'var(--espresso-mid)',
      marginTop: 6
    }
  }, "Search a brand, a shade or both")), !brand ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "dupe-input",
    style: inputWrap
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)',
      fontSize: 22,
      lineHeight: 1
    }
  }, "\u2315"), /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: brandQuery,
    onChange: e => setBrandQuery(e.target.value),
    onKeyDown: e => {
      if (e.key !== 'Enter') return;
      if (typedHex && !brandMatches[0] && !shadeHits) {
        openChartHex();
        window.location.href = chartHexUrl;
      } else if (brandMatches[0]) pickBrand(brandMatches[0]);else if (shadeHits) pickQuickShade(shadeHits.list[0]);else if (missedShade) pickBrand(missedShade.brand);
    },
    placeholder: "MAC Ruby Woo, Pillow Talk\u2026",
    "aria-label": "Brand or shade",
    style: inputStyle
  }), brandQuery && /*#__PURE__*/React.createElement("button", {
    onClick: () => setBrandQuery(''),
    "aria-label": "Clear search",
    style: clearBtn
  }, "\xD7")), typedHex && /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      padding: '8px 0'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      color: 'var(--espresso)',
      margin: '0 0 10px'
    }
  }, "This box searches brand and shade names, not color codes."), /*#__PURE__*/React.createElement("a", {
    href: chartHexUrl,
    onClick: openChartHex,
    style: {
      ...PILL_TAG,
      fontSize: TYPE.link,
      padding: '7px 14px 6px',
      borderRadius: 20,
      display: 'inline-block',
      textDecoration: 'none'
    }
  }, `See lipsticks near #${typedHex} →`)), !typedHex && brandQuery.trim() && brandMatches.length === 0 && !shadeHits && normSearch(brandQuery).length >= 3 && /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      padding: '8px 0'
    }
  }, missedShade ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    style: emptyNote
  }, "No ", /*#__PURE__*/React.createElement(NoTr, null, brandName(missedShade.brand)), " ", /*#__PURE__*/React.createElement("span", null, `shade matches "${missedShade.rest}". It may not be in the catalogue.`)), /*#__PURE__*/React.createElement("button", {
    onClick: () => pickBrand(missedShade.brand),
    style: {
      ...photoFallbackBtn,
      display: 'block',
      margin: '6px auto 0'
    }
  }, "See all ", /*#__PURE__*/React.createElement(NoTr, null, brandName(missedShade.brand)), " shades")) : /*#__PURE__*/React.createElement("p", {
    style: emptyNote
  }, `No brand or shade matches "${brandQuery.trim()}". It may not be in the catalogue.`), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.gtag?.('event', 'dupe_photo_fallback', {
        step: 'brand_no_results',
        query: brandQuery.trim().toLowerCase()
      });
      onUsePhoto();
    },
    style: photoFallbackBtn
  }, "Match it from a photo \u2192"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.gtag?.('event', 'dupe_wheel_fallback', {
        step: 'brand_no_results',
        query: brandQuery.trim().toLowerCase()
      });
      onUseWheel();
    },
    style: photoFallbackBtn
  }, "Pick the color on the wheel \u2192"))), (brandMatches.length > 0 || shadeHits) && /*#__PURE__*/React.createElement("div", {
    style: {
      ...suggestBox,
      maxHeight: 308
    }
  }, brandRows.length > 0 && shadeHits && /*#__PURE__*/React.createElement("span", {
    style: {
      ...stepLabel,
      padding: '6px 12px 2px'
    }
  }, "Brands"), brandRows.map(b => /*#__PURE__*/React.createElement("button", _extends({
    key: b,
    onClick: () => pickBrand(b)
  }, hov(), {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      padding: '9px 12px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      textAlign: 'left',
      transition: 'background 0.12s'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(b))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 11,
      color: 'var(--text-muted)',
      marginLeft: 'auto',
      flexShrink: 0
    }
  }, brandCounts[b], " shade", brandCounts[b] !== 1 ? 's' : ''))), brandRows.length > 0 && shadeHits && /*#__PURE__*/React.createElement("span", {
    style: {
      ...stepLabel,
      padding: '10px 12px 2px'
    }
  }, "Shades"), shadeHits?.list.map((p, i) => /*#__PURE__*/React.createElement("button", _extends({
    key: i,
    onTouchStart: e => {
      touchStartY.current = e.touches[0].clientY;
    },
    onTouchEnd: e => {
      if (Math.abs(e.changedTouches[0].clientY - touchStartY.current) < 10) {
        e.preventDefault();
        pickQuickShade(p);
      }
    },
    onClick: () => pickQuickShade(p)
  }, hov(), {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      width: '100%',
      padding: '8px 10px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      transition: 'background 0.12s'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 24,
      height: 24,
      borderRadius: '50%',
      background: p.hex,
      flexShrink: 0,
      boxShadow: `0 1px 4px ${p.hex}66`,
      border: '1px solid rgba(42,26,20,0.08)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: '0.05em',
      textTransform: 'uppercase',
      color: 'var(--espresso)',
      lineHeight: 1.25,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand)), " \xB7 ", /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product)))))))) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: chip
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(brand))), /*#__PURE__*/React.createElement("button", {
    onClick: changeBrand,
    title: "Change brand",
    style: chipX
  }, "\xD7"))), !product ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: stepLabel
  }, "Shade")), /*#__PURE__*/React.createElement("div", {
    className: "dupe-input",
    style: inputWrap
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)',
      fontSize: 22,
      lineHeight: 1
    }
  }, "\u2315"), /*#__PURE__*/React.createElement("input", {
    autoFocus: true,
    value: shadeQuery,
    onChange: e => setShadeQuery(e.target.value),
    onKeyDown: e => {
      if (e.key !== 'Enter') return;
      if (shadeMatches[0]) pickShade(shadeMatches[0]);else if (elsewhere?.shades[0]) pickOtherShade(elsewhere.shades[0]);else if (elsewhere?.brands[0]) pickBrand(elsewhere.brands[0]);
    },
    placeholder: "Search a shade or product\u2026",
    "aria-label": "Shade or product",
    style: inputStyle
  }), shadeQuery && /*#__PURE__*/React.createElement("button", {
    onClick: () => setShadeQuery(''),
    "aria-label": "Clear search",
    style: clearBtn
  }, "\xD7")), shadeMatches.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: emptyNote
  }, "No ", /*#__PURE__*/React.createElement(NoTr, null, brandName(brand)), " ", /*#__PURE__*/React.createElement("span", null, `shades match "${shadeQuery.trim()}".`)), elsewhere ? /*#__PURE__*/React.createElement("div", {
    style: {
      ...suggestBox,
      maxHeight: 308
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...stepLabel,
      padding: '6px 12px 2px'
    }
  }, "Other brands"), elsewhere.brands.map(b => /*#__PURE__*/React.createElement("button", _extends({
    key: b,
    onClick: () => pickBrand(b)
  }, hov(), {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      padding: '9px 12px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      textAlign: 'left',
      transition: 'background 0.12s'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(b))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 11,
      color: 'var(--text-muted)',
      marginLeft: 'auto',
      flexShrink: 0
    }
  }, brandCounts[b], " shade", brandCounts[b] !== 1 ? 's' : ''))), elsewhere.shades.map((p, i) => /*#__PURE__*/React.createElement("button", _extends({
    key: i,
    onTouchStart: e => {
      touchStartY.current = e.touches[0].clientY;
    },
    onTouchEnd: e => {
      if (Math.abs(e.changedTouches[0].clientY - touchStartY.current) < 10) {
        e.preventDefault();
        pickOtherShade(p);
      }
    },
    onClick: () => pickOtherShade(p)
  }, hov(), {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      width: '100%',
      padding: '8px 10px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      transition: 'background 0.12s'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 24,
      height: 24,
      borderRadius: '50%',
      background: p.hex,
      flexShrink: 0,
      boxShadow: `0 1px 4px ${p.hex}66`,
      border: '1px solid rgba(42,26,20,0.08)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: '0.05em',
      textTransform: 'uppercase',
      color: 'var(--espresso)',
      lineHeight: 1.25,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand)), " \xB7 ", /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product))))))) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.gtag?.('event', 'dupe_photo_fallback', {
        step: 'shade_no_results',
        brand,
        query: shadeQuery.trim().toLowerCase()
      });
      onUsePhoto();
    },
    style: photoFallbackBtn
  }, "Can't find it? Match from a photo \u2192"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.gtag?.('event', 'dupe_wheel_fallback', {
        step: 'shade_no_results',
        brand,
        query: shadeQuery.trim().toLowerCase()
      });
      onUseWheel();
    },
    style: photoFallbackBtn
  }, "Pick the color on the wheel \u2192"))) : /*#__PURE__*/React.createElement("div", {
    style: {
      ...suggestBox,
      maxHeight: 308
    }
  }, shadeMatches.map((p, i) => /*#__PURE__*/React.createElement("button", _extends({
    key: i,
    onTouchStart: e => {
      touchStartY.current = e.touches[0].clientY;
    },
    onTouchEnd: e => {
      if (Math.abs(e.changedTouches[0].clientY - touchStartY.current) < 10) {
        e.preventDefault();
        pickShade(p);
      }
    },
    onClick: () => pickShade(p)
  }, hov(), {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      width: '100%',
      padding: '8px 10px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      transition: 'background 0.12s'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 24,
      height: 24,
      borderRadius: '50%',
      background: p.hex,
      flexShrink: 0,
      boxShadow: `0 1px 4px ${p.hex}66`,
      border: '1px solid rgba(42,26,20,0.08)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: '0.05em',
      textTransform: 'uppercase',
      color: 'var(--espresso)',
      lineHeight: 1.25,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.product)), " \xB7 ", p.finish)))))) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: stepLabel
  }, "Matching this shade")), /*#__PURE__*/React.createElement("div", {
    className: "dupe-card-desktop",
    style: {
      flexDirection: 'column',
      background: '#fff',
      borderRadius: 16,
      border: '1px solid var(--border)',
      boxShadow: '0 2px 12px var(--shadow)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 252,
      background: 'var(--cream-dark)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    role: "img",
    "aria-label": `Swatch ${product.hex}`,
    title: product.hex,
    style: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 22,
      background: product.hex
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 16,
      right: 16,
      bottom: 16,
      left: 38
    }
  }, /*#__PURE__*/React.createElement(ProductThumb, {
    product: product,
    width: "100%",
    height: "100%",
    fit: "contain",
    radius: 0,
    ring: false,
    tint: false,
    photoPx: 600
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 10,
      right: 10
    }
  }, pickedHeart)), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 20px 18px',
      borderTop: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(product.brand))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Gloock',
      fontSize: TYPE.name,
      color: 'var(--espresso-mid)',
      lineHeight: 1.2,
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(product.shade))), product.product && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      color: 'var(--text-muted)',
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(product.product))), pickedLabel && /*#__PURE__*/React.createElement("div", {
    style: {
      ...RED_LABEL_STYLE,
      fontSize: TYPE.eyebrow,
      marginTop: 6
    }
  }, pickedLabel), /*#__PURE__*/React.createElement("dl", {
    style: {
      display: 'grid',
      gridTemplateColumns: `repeat(${pickedFacts.length}, 1fr)`,
      gap: 6,
      margin: '12px 0 0'
    }
  }, pickedFacts.map(([label, value]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      background: 'var(--cream)',
      borderRadius: 10,
      padding: '8px 10px',
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("dt", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.eyebrow,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: 'var(--espresso-mid)'
    }
  }, label), /*#__PURE__*/React.createElement("dd", {
    style: {
      margin: 0,
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      fontWeight: 500,
      color: 'var(--espresso)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, value)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '4px 8px',
      marginTop: 12
    }
  }, pickedHex, product.discontinued && /*#__PURE__*/React.createElement(DiscontinuedTag, null)))), /*#__PURE__*/React.createElement("div", {
    className: "dupe-card-mobile",
    style: {
      alignItems: 'center',
      gap: 14,
      padding: '14px 16px',
      background: '#fff',
      borderRadius: 16,
      border: '1px solid var(--border)',
      boxShadow: '0 2px 12px var(--shadow)'
    }
  }, /*#__PURE__*/React.createElement(ProductThumb, {
    product: product,
    size: 56
  }), /*#__PURE__*/React.createElement(ShadeChip, {
    hex: product.hex,
    height: 56,
    width: 9
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(product.brand))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 16,
      color: 'var(--espresso-mid)',
      lineHeight: 1.2
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(product.shade))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      lineHeight: 1.35
    }
  }, [product.product && titleCase(product.product), ...pickedFacts.filter(f => f[0] !== 'Type').map(f => f[1])].filter(Boolean).join(' · ')), pickedLabel && /*#__PURE__*/React.createElement("div", {
    style: {
      ...RED_LABEL_STYLE,
      fontSize: TYPE.eyebrow
    }
  }, pickedLabel), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '2px 8px',
      marginTop: 2
    }
  }, pickedHex, product.discontinued && /*#__PURE__*/React.createElement(DiscontinuedTag, null))), /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'flex-start'
    }
  }, pickedHeart)), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSelect(null),
    style: {
      alignSelf: 'flex-start',
      fontSize: 11,
      fontFamily: 'Hanken Grotesk',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: 'var(--blush-deep)',
      background: 'transparent',
      border: '1px solid var(--blush-deep)',
      borderRadius: 20,
      padding: '6px 14px',
      cursor: 'pointer'
    }
  }, "\u2190 Pick another shade"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: 'var(--text-muted)',
      textAlign: 'center',
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "only-wide"
  }, "Closest dupes are ranked on the right \u2192"), /*#__PURE__*/React.createElement("span", {
    className: "only-stacked"
  }, "Closest dupes are ranked below \u2193")))), !product && !brandQuery.trim() && !shadeQuery.trim() && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6,
      borderLeft: '2px solid var(--blush-deep)',
      padding: '2px 0 2px 14px'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.eyebrow,
      fontWeight: 500,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color: 'var(--blush-deep)'
    }
  }, "Can't find your lipstick?"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.gtag?.('event', 'dupe_photo_fallback', {
        step: 'header'
      });
      onUsePhoto();
    },
    style: {
      marginTop: 4,
      padding: 0,
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.caption,
      color: 'var(--espresso-mid)',
      background: 'transparent',
      border: 'none',
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      cursor: 'pointer'
    }
  }, "Match from a photo")), !product && popularProducts.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 14
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: stepLabel
  }, "Popular shades"), /*#__PURE__*/React.createElement("div", {
    className: "popular-list",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: 22,
      marginTop: 2
    }
  }, popularProducts.map(({
    p,
    pick
  }, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    className: "popular-pick",
    onClick: () => pickPopular({
      p,
      pick
    }),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      minWidth: 0,
      padding: '10px 0',
      background: 'transparent',
      border: 'none',
      borderBottom: '1px solid var(--border)',
      cursor: 'pointer',
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 10,
      height: 26,
      borderRadius: 2,
      background: p.hex,
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "popular-pick-shade",
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.body,
      color: 'var(--espresso)',
      lineHeight: 1.3,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, titleCase(p.shade))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: TYPE.micro,
      color: 'var(--text-muted)',
      lineHeight: 1.3
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, brandName(p.brand)))))))));
}

// Mode icons for the in-app mode bar: one-color line versions of the landing card pictures,
// drawn in currentColor, with lighter tints standing in for the pictures' colors
const wheelRing = (r, width, opacity) => {
  const seg = 2 * Math.PI * r / 8;
  return /*#__PURE__*/React.createElement("circle", {
    cx: "10",
    cy: "10",
    r: r,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: width,
    opacity: opacity,
    strokeDasharray: `${seg - 0.9} 0.9`
  });
};
const iconBullet = (x, tilt) => /*#__PURE__*/React.createElement("g", {
  transform: `rotate(${tilt} ${x + 2.5} 18)`
}, /*#__PURE__*/React.createElement("path", {
  d: `M${x + 1} 8V5Q${x + 1} 1.8 ${x + 4} 1.5V8Z`,
  fill: "currentColor"
}), /*#__PURE__*/React.createElement("rect", {
  x: x + 0.5,
  y: "8",
  width: "4",
  height: "3",
  fill: "currentColor",
  opacity: "0.4"
}), /*#__PURE__*/React.createElement("rect", {
  x: x,
  y: "11",
  width: "5",
  height: "7",
  rx: "0.8",
  fill: "currentColor",
  opacity: "0.75"
}));
const MODE_ICONS = {
  wheel: (s = 26) => /*#__PURE__*/React.createElement("svg", {
    width: s,
    height: s,
    viewBox: "0 0 20 20",
    "aria-hidden": "true"
  }, wheelRing(8.2, 2.2, 0.5), wheelRing(5.4, 2, 0.75), wheelRing(2.8, 1.8, 1)),
  dupe: (s = 26) => /*#__PURE__*/React.createElement("svg", {
    width: s,
    height: s,
    viewBox: "0 0 20 20",
    "aria-hidden": "true"
  }, iconBullet(1.5, -6), iconBullet(13.5, 6), /*#__PURE__*/React.createElement("path", {
    d: "M8.3 9.2q.85-.8 1.7 0t1.7 0M8.3 11.4q.85-.8 1.7 0t1.7 0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "0.9",
    strokeLinecap: "round"
  })),
  photo: (s = 26) => /*#__PURE__*/React.createElement("svg", {
    width: s,
    height: s,
    viewBox: "0 0 20 20",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M2 6V4.5Q2 3 3.5 3H5M15 3h1.5Q18 3 18 4.5V6M18 14v1.5Q18 17 16.5 17H15M5 17H3.5Q2 17 2 15.5V14",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.3",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    transform: "translate(4.5 6.15) scale(0.11)",
    fill: "currentColor",
    d: "M1 34C8 20 20 3 34 3C42 3 46 9 50 12C54 9 58 3 66 3C80 3 92 20 99 34C82 33 66 30 50 32C34 30 18 33 1 34Z M2 37C18 38 34 37 50 38C66 37 82 38 98 37C90 56 72 68 50 68C28 68 10 56 2 37Z"
  })),
  hex: (s = 26) => /*#__PURE__*/React.createElement("svg", {
    width: s,
    height: s,
    viewBox: "0 0 20 20",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "2",
    y: "2",
    width: "16",
    height: "16",
    rx: "3",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.2",
    opacity: "0.6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 2.6v14.8M2.6 10h14.8",
    stroke: "currentColor",
    strokeWidth: "0.7",
    opacity: "0.35"
  }), [5.5, 8.5, 11.5, 14.5].flatMap(x => [5.5, 8.5, 11.5, 14.5].map(y => /*#__PURE__*/React.createElement("circle", {
    key: `${x}-${y}`,
    cx: x,
    cy: y,
    r: "0.95",
    fill: "currentColor",
    opacity: "0.45"
  }))), /*#__PURE__*/React.createElement("circle", {
    cx: "13",
    cy: "7",
    r: "2.6",
    fill: "currentColor",
    stroke: "#fff",
    strokeWidth: "1.2"
  })),
  list: (s = 26) => /*#__PURE__*/React.createElement("svg", {
    width: s,
    height: s,
    viewBox: "0 0 20 20",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M10 17 C10 17 2.5 12.4 2.5 7.3 C2.5 4.7 4.5 3 6.7 3 C8.1 3 9.3 3.7 10 4.9 C10.7 3.7 11.9 3 13.3 3 C15.5 3 17.5 4.7 17.5 7.3 C17.5 12.4 10 17 10 17 Z",
    fill: "currentColor",
    fillOpacity: "0.25",
    stroke: "currentColor",
    strokeWidth: "1.2",
    strokeLinejoin: "round"
  }))
};

// Landing card pictures: each mode drawn as its own small object (Claude Design "Search landing" 3a)
// Three depth rings of twelve wheel colors, light outside to deep inside
const LANDING_WHEEL_RINGS = [{
  inner: 70,
  outer: 100,
  colors: ['#D8363B', '#DE2A21', '#EA8E83', '#D9A083', '#C48C7F', '#C26F67', '#AF5F64', '#E979AF', '#F1ABB7', '#E58297', '#EFBFBB', '#CA7780']
}, {
  inner: 47,
  outer: 68,
  colors: ['#B5252C', '#B12D1E', '#D85D5B', '#C47159', '#B07774', '#AA6155', '#92515A', '#883042', '#A22956', '#B73E78', '#CB6C7E', '#C14D5D']
}, {
  inner: 22.5,
  outer: 44,
  colors: ['#9C0822', '#7E1C11', '#BA5250', '#945C55', '#76433D', '#50332C', '#6B272B', '#6C3348', '#801628', '#DC3092', '#D23658', '#A4333E']
}];
const ringGradient = colors => `conic-gradient(from -15deg, ${colors.map((c, i) => `${c} ${i * 30}deg ${i * 30 + 27.5}deg, var(--cream) ${i * 30 + 27.5}deg ${i * 30 + 30}deg`).join(', ')})`;
function LandingWheelArt() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '72%',
      aspectRatio: '1',
      borderRadius: '50%',
      background: 'var(--cream)',
      boxShadow: '0 0 0 1px var(--border), 0 6px 24px rgba(42,26,20,0.10)'
    }
  }, LANDING_WHEEL_RINGS.map(({
    inner,
    outer,
    colors
  }) => {
    const mask = outer === 100 ? `radial-gradient(circle closest-side, transparent ${inner}%, #000 ${inner + 0.5}%)` : `radial-gradient(circle closest-side, transparent ${inner - 0.5}%, #000 ${inner}%, #000 ${outer}%, transparent ${outer + 0.5}%)`;
    return /*#__PURE__*/React.createElement("div", {
      key: inner,
      style: {
        position: 'absolute',
        inset: '3%',
        borderRadius: '50%',
        background: ringGradient(colors),
        WebkitMask: mask,
        mask
      }
    });
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: '19%',
      aspectRatio: '1',
      transform: 'translate(-50%,-50%)',
      borderRadius: '50%',
      background: 'var(--cream)',
      boxShadow: '0 0 0 1px #D8C8B8'
    }
  }));
}

// The picker dot shared by the photo and chart pictures
const landingPickDot = (left, top, size, color) => ({
  position: 'absolute',
  left,
  top,
  width: size,
  height: size,
  margin: -size / 2,
  borderRadius: '50%',
  border: '3px solid #fff',
  background: color,
  boxShadow: '0 0 0 1.5px var(--espresso), 0 4px 12px rgba(42,26,20,0.32)'
});
function LandingPhotoArt() {
  const corner = (pos, sides) => ({
    position: 'absolute',
    ...pos,
    width: 16,
    height: 16,
    ...sides
  });
  const line = '2px solid var(--espresso)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '66%',
      aspectRatio: '4/3',
      background: 'var(--cream)',
      borderRadius: 14,
      boxShadow: '0 0 0 1px var(--border), 0 8px 20px rgba(42,26,20,0.08)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "landing-corner",
    style: corner({
      left: 10,
      top: 10
    }, {
      borderLeft: line,
      borderTop: line,
      borderTopLeftRadius: 4
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "landing-corner",
    style: corner({
      right: 10,
      top: 10
    }, {
      borderRight: line,
      borderTop: line,
      borderTopRightRadius: 4
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "landing-corner",
    style: corner({
      left: 10,
      bottom: 10
    }, {
      borderLeft: line,
      borderBottom: line,
      borderBottomLeftRadius: 4
    })
  }), /*#__PURE__*/React.createElement("span", {
    className: "landing-corner",
    style: corner({
      right: 10,
      bottom: 10
    }, {
      borderRight: line,
      borderBottom: line,
      borderBottomRightRadius: 4
    })
  }), /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 100 70",
    style: {
      width: '62%'
    },
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("path", {
    fill: "#C41E3A",
    d: "M1 34C8 20 20 3 34 3C42 3 46 9 50 12C54 9 58 3 66 3C80 3 92 20 99 34C82 33 66 30 50 32C34 30 18 33 1 34Z M2 37C18 38 34 37 50 38C66 37 82 38 98 37C90 56 72 68 50 68C28 68 10 56 2 37Z"
  })), /*#__PURE__*/React.createElement("span", {
    className: "landing-pick",
    style: landingPickDot('58%', '60%', 26, '#C41E3A')
  }));
}
function LandingBullet({
  bullet,
  sleeve,
  base,
  tilt,
  label
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      transform: `rotate(${tilt}deg)`,
      transformOrigin: 'bottom center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 44,
      background: bullet,
      borderRadius: '26px 3px 0 0 / 38px 3px 0 0'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 30,
      background: sleeve,
      borderRadius: '3px 3px 0 0'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 44,
      height: 70,
      background: base,
      borderRadius: '4px 4px 10px 10px'
    }
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color: 'var(--espresso-mid)'
    }
  }, label));
}
function LandingDupeArt() {
  return /*#__PURE__*/React.createElement("div", {
    className: "landing-art-dupe",
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 22
    }
  }, /*#__PURE__*/React.createElement(LandingBullet, {
    bullet: "#B5263A",
    sleeve: "#D9B98A",
    base: "var(--espresso)",
    tilt: -6,
    label: "Yours"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 36,
      lineHeight: 1,
      color: 'var(--text-muted)',
      alignSelf: 'center'
    }
  }, "\u2248"), /*#__PURE__*/React.createElement(LandingBullet, {
    bullet: "#BA2A3C",
    sleeve: "#E6CFC2",
    base: "var(--blush)",
    tilt: 6,
    label: "Its twin"
  }));
}

// A slice of the color chart: dots on a sunflower spiral across the a*/b* plane at L 50,
// keeping only those inside the sRGB gamut
const LANDING_CHART_DOTS = (() => {
  const S = 80,
    N = 300,
    R = S * 0.96;
  const gam = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  const k = t => {
    const c = t * t * t;
    return c > 0.008856 ? c : (t - 16 / 116) / 7.787;
  };
  const out = [];
  for (let i = 0; i < N; i++) {
    const r = R * Math.sqrt((i + 0.5) / N),
      t = i * 2.39996323,
      a = r * Math.cos(t),
      b = r * Math.sin(t);
    const fy = (50 + 16) / 116,
      X = 0.95047 * k(fy + a / 500),
      Y = k(fy),
      Z = 1.08883 * k(fy - b / 200);
    const rgb = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    if (!rgb.every(c => c >= -0.002 && c <= 1.002)) continue;
    const hex = rgb.map(c => ('0' + Math.round(Math.max(0, Math.min(1, gam(c))) * 255).toString(16)).slice(-2)).join('');
    out.push({
      x: `${((a + S) / (2 * S) * 100).toFixed(2)}%`,
      y: `${((S - b) / (2 * S) * 100).toFixed(2)}%`,
      c: '#' + hex
    });
  }
  return out;
})();
function LandingChartArt() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '82%',
      aspectRatio: '1',
      background: 'var(--cream)',
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 0 0 1px var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      left: '50%',
      top: 0,
      bottom: 0,
      width: 1,
      background: '#D8C8BC'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: '50%',
      left: 0,
      right: 0,
      height: 1,
      background: '#D8C8BC'
    }
  }), LANDING_CHART_DOTS.map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      position: 'absolute',
      left: d.x,
      top: d.y,
      width: '4.6%',
      aspectRatio: '1',
      transform: 'translate(-50%,-50%)',
      borderRadius: '50%',
      background: d.c
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "landing-pick",
    style: landingPickDot('78%', '34%', 28, '#B0243A')
  }));
}
function LandingCard({
  art,
  title,
  desc,
  href,
  onClick
}) {
  // A real link where the tool has its own page (crawlable, opens in a new tab);
  // a plain click still switches in place
  const Tag = href ? 'a' : 'div';
  return /*#__PURE__*/React.createElement(Tag, {
    href: href,
    className: "landing-card",
    onClick: e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      onClick();
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "landing-art",
    "aria-hidden": "true"
  }, art), /*#__PURE__*/React.createElement("div", {
    className: "landing-card-text"
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: 'Gloock',
      fontWeight: 400,
      fontSize: 23,
      lineHeight: 1.1,
      color: 'var(--espresso)'
    }
  }, title), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 14,
      lineHeight: 1.55,
      color: 'var(--espresso-mid)',
      textWrap: 'pretty'
    }
  }, desc)));
}
function Landing({
  onPick
}) {
  const cards = [{
    id: 'wheel',
    title: 'Explore the color wheel',
    desc: 'Start from 46 shades on a color wheel, then go lighter or deeper.',
    art: /*#__PURE__*/React.createElement(LandingWheelArt, null)
  }, {
    id: 'dupe',
    title: 'Find a dupe',
    desc: 'Name a lipstick you own and see what matches.',
    art: /*#__PURE__*/React.createElement(LandingDupeArt, null)
  }, {
    id: 'photo',
    title: 'Match a photo',
    desc: 'Drop in any photo and tap the shade you want.',
    art: /*#__PURE__*/React.createElement(LandingPhotoArt, null)
  }, {
    id: 'hex',
    title: 'Use the color chart',
    desc: 'Pinpoint from hundreds of shades, or paste a hex code.',
    art: /*#__PURE__*/React.createElement(LandingChartArt, null)
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("h2", {
    className: "landing-lede"
  }, "Explore over 24,000 lipsticks by color")), /*#__PURE__*/React.createElement("div", {
    className: "landing-grid"
  }, cards.map(c => /*#__PURE__*/React.createElement(LandingCard, {
    key: c.id,
    art: c.art,
    title: c.title,
    desc: c.desc,
    href: MODE_PAGES[c.id]?.path,
    onClick: () => onPick(c.id)
  }))));
}

// ── Main App ──────────────────────────────────────────────────────────────────
// Shown where results or the dupe search would be while the catalogue is still
// arriving (supabase-data.js loads it in parallel with the app).
function CatalogueLoading() {
  return /*#__PURE__*/React.createElement("div", {
    role: "status",
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
      padding: '48px 16px',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "preload-spinner"
  }), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 15,
      color: 'var(--text-muted)'
    }
  }, "Loading over 24,000 shades\u2026"));
}

// Replaces the whole app when the catalogue can't be loaded, so visitors don't
// get a working-looking UI where every search says "no matches".
function DataLoadError() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 18,
      padding: 24,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Gloock',
      fontSize: 26,
      color: 'var(--espresso)'
    }
  }, "We couldn't load the lipstick catalogue."), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 14,
      color: 'var(--text-muted)',
      maxWidth: 380,
      lineHeight: 1.6
    }
  }, "This is usually a brief connection hiccup. Please try again in a moment."), /*#__PURE__*/React.createElement("button", {
    onClick: () => location.reload(),
    style: {
      padding: '10px 22px',
      borderRadius: 24,
      border: '1.5px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk, sans-serif',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase'
    }
  }, "Refresh"));
}
function App() {
  // Runs after the first screen's own effects (children's run first), so those can tell a landing from a later switch
  useEffect(() => {
    appMounted = true;
  }, []);
  // 'loading' | 'ready' | 'error' — see supabase-data.js
  const [dataStatus, setDataStatus] = useState(() => window.LIPSTICK_DATA_STATUS);
  useEffect(() => {
    const onData = () => setDataStatus(window.LIPSTICK_DATA_STATUS);
    window.addEventListener('lipstick-data', onData);
    onData(); // in case it settled between the first render and this effect
    return () => window.removeEventListener('lipstick-data', onData);
  }, []);
  const dataReady = dataStatus === 'ready';

  // Link this page was opened with, if any — see parseSharedLink
  const [initialLink] = useState(() => parseSharedLink(window.location.search));
  // Result filters as URL pairs — from the link at first, then whatever ResultsTable reports
  const [filterParams, setFilterParams] = useState(() => filterParamsFrom(window.location.search));
  useEffect(() => {
    if (initialLink && initialLink.type !== 'favorites') window.gtag?.('event', 'open_shared_link', {
      link_type: initialLink.type
    });
  }, []);

  // A ?color= link that is exactly a wheel color opens on the wheel with that
  // segment selected (that's how a wheel pick is shared); any other hex opens
  // the custom-color picker
  const [initialWheelColor] = useState(() => initialLink?.type === 'color' && PAGE_MODE !== 'hex' ? LIPSTICK_DATA.find(c => c.hex.toLowerCase() === initialLink.hex) || null : null);
  // A From Favorites address reopens the tab on the shade it showed, or the last one saved if that is gone
  const [initialFavorite] = useState(() => {
    if (initialLink?.type !== 'favorites') return null;
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('lipstick-wishlist') || '[]');
    } catch {}
    const k = initialLink.pick && `${initialLink.pick.brand}|${initialLink.pick.shade}`;
    return saved.find(p => `${p.brand}|${p.shade}` === k) || saved[saved.length - 1] || null;
  });
  const [selectedColor, setSelectedColor] = useState(() => initialWheelColor || initialFavorite && {
    ...listSeed(initialFavorite),
    auto: true
  });
  const [hoveredId, setHoveredId] = useState(null);
  const resultsRef = React.useRef(null);
  const [toneIdx, setToneIdx] = useState(null);
  const [mode, setMode] = useState(() => {
    // 'landing' | 'wheel' | 'photo' | 'hex' | 'dupe' | 'list'
    if (initialLink?.type === 'color') return initialWheelColor ? 'wheel' : 'hex';
    if (initialLink?.type === 'dupe') return 'dupe';
    if (initialLink?.type === 'photo') return 'photo';
    if (initialLink?.type === 'favorites') return initialFavorite ? 'list' : 'wheel';
    if (PAGE_MODE) return PAGE_MODE;
    try {
      return localStorage.getItem('lipstick-visited') ? 'wheel' : 'landing';
    } catch {
      return 'landing';
    }
  });
  // Photo match: up to 3 samples, each { hex, shades, saveId, name } or null while empty. hex is the sample's one
  // color (shown and saved), shades the ones inside its circle, which the results match. saveId is the color's brand
  // ('photo:<id>') once saved; moving a sample starts it over, and the saved color stays in My Favorites.
  const [photoPicks, setPhotoPicks] = useState(initialLink?.picks || NO_PICKS);
  const [photoSlot, setPhotoSlot] = useState(0); // the sample a tap on the photo fills or moves
  const [photoView, setPhotoView] = useState(initialLink?.show ?? 'all'); // whose results show: 'all', or one sample's index
  const [photoCount, setPhotoCount] = useState(null); // matches listed, for the button under the photo
  const photoTaken = photoPicks.map((x, i) => x && {
    ...x,
    i,
    label: `Sample ${i + 1}`
  }).filter(Boolean);
  const photoAll = photoTaken.length > 1 && (photoView === 'all' || !photoPicks[photoView]);
  const photoOne = photoAll ? null : photoTaken.find(x => x.i === photoView) || photoTaken[0];
  const photoKey = photoTaken.map(x => x.i + x.hex + x.shades).join();
  const photoSaved = x => !!x?.saveId && wishlist.some(p => p.brand === x.saveId);
  const carriedPhoto = React.useRef(null); // a photo opened on the color chart, taken along to Photo match
  function clearPhoto() {
    setPhotoPicks(NO_PICKS);
    setPhotoSlot(0);
    setPhotoView('all');
  }
  function takeSample(i, hex, shades) {
    if (window.innerWidth <= 900) setPhotoView('all');
    if (photoPicks[i]?.hex === hex) {
      // Resized without changing the color: new matches, but still the same sample (and saved color)
      if (`${photoPicks[i].shades}` !== `${shades}`) setPhotoPicks(prev => prev.map((x, k) => k === i ? {
        ...x,
        shades
      } : x));
      return;
    }
    window.gtag?.('event', 'select_color', {
      method: 'photo',
      hex
    });
    setPhotoPicks(prev => prev.map((x, k) => k === i ? {
      hex,
      shades,
      saveId: null,
      name: ''
    } : x));
    // The next tap fills the next empty one; a sample being moved stays chosen
    if (!photoPicks[i]) {
      const empty = [...photoPicks.keys()].filter(k => k !== i && !photoPicks[k]);
      if (empty.length) setPhotoSlot(empty.find(k => k > i) ?? empty[0]);
    }
  }
  // The slots are only for the photo: results show all samples until one of the results' own buttons is used.
  // On phones, where the results are out of sight below, going back to the photo puts them on all again.
  function chooseSlot(i) {
    setPhotoSlot(i);
    if (window.innerWidth <= 900) setPhotoView('all');
  }
  // Custom color: hexDraft is where the dot sits on the map, hexHex the color whose matches were asked for
  const nearbyLink = initialLink?.type === 'color' && !initialWheelColor && initialLink.nearby ? initialLink.hex : null;
  // Without a link the chart opens on CHART_OPENING with its results showing, where they sit beside the map
  // (wide screens); when the columns stack they'd cover it in a sheet, so there they wait for the button.
  const linkedHex = initialLink?.type === 'color' && !initialWheelColor && !nearbyLink ? initialLink.hex : null;
  const openingHex = draftColor(draftFromLab(hexToLab(chartOpeningHex()))).hex;
  const [hexHex, setHexHex] = useState(linkedHex || (!nearbyLink && window.innerWidth > 900 ? openingHex : null));
  const [hexDraft, setHexDraft] = useState(() => draftFromLab(hexToLab(linkedHex || nearbyLink || chartOpeningHex())));
  const [hexOrigin, setHexOrigin] = useState(hexDraft);
  // center of the map's close-up, or null for the full map
  const [shadeZoom, setShadeZoom] = useState(() => {
    if (!nearbyLink) return null;
    const c = draftColor(hexDraft);
    return {
      a: c.a,
      b: c.b
    };
  });
  const [shadeInfo, setShadeInfo] = useState(null);
  const [dupeProduct, setDupeProduct] = useState(null);
  // Filters to open the next results with: a popular shade's own in the Dupe Finder, or those Back brings back
  const nextFilters = React.useRef(null);
  // Set while Back brings a lipstick back: not a new pick, so no event and no scroll to the results
  const dupeFromBack = React.useRef(false);
  // Bumped to remount DupeFinder, clearing its brand/shade search back to step 1
  const [dupeResetKey, setDupeResetKey] = useState(0);
  const [pinnedItems, setPinnedItems] = useState([]);
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lipstick-wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [showWishlist, setShowWishlist] = useState(false);
  // "brand|shade" of a visitor's first-ever heart, while My Favorites shows it off
  const [firstHeartKey, setFirstHeartKey] = useState(null);
  const [sharedListKeys, setSharedListKeys] = useState(initialLink?.type === 'list' ? initialLink.keys : null);
  const [showTweaks, setShowTweaks] = useState(false);

  // "My Lipstick Vibe" (saved finish, undertone and depth preferences) is gone; drop what it stored
  useEffect(() => {
    try {
      localStorage.removeItem('lipstick-vibe');
    } catch {}
  }, []);

  // Persist wishlist
  useEffect(() => {
    localStorage.setItem('lipstick-wishlist', JSON.stringify(wishlist));
  }, [wishlist]);
  function switchMode(id, ui_source = 'tabs', photo = null) {
    carriedPhoto.current = photo;
    setMode(id);
    // Filters belong to the tab they were set on (the wheel keeps its own between colors)
    setFilterParams([]);
    localStorage.setItem('lipstick-visited', '1');
    window.gtag?.('event', 'select_mode', {
      mode: id,
      ui_source
    });
    if (id === 'wheel') {
      setSelectedColor(null);
      clearPhoto();
      setHexHex(null);
      setDupeProduct(null);
    } else if (id === 'photo') {
      setSelectedColor(null);
      setHexHex(null);
      setDupeProduct(null);
    } else if (id === 'hex') {
      setSelectedColor(null);
      clearPhoto();
      setDupeProduct(null);
    } else if (id === 'dupe') {
      setSelectedColor(null);
      clearPhoto();
      setHexHex(null);
      setDupeProduct(null);
    } else {
      // From Favorites opens on the last shade saved, so there are results straight away
      const last = wishlist[wishlist.length - 1];
      setSelectedColor(last ? {
        ...listSeed(last),
        auto: true
      } : null);
      clearPhoto();
      setHexHex(null);
      setDupeProduct(null);
    }
  }

  // Saved straight away with a dated name, so naming it is optional. Returns the saved color's id
  function savePhotoColor(hex, ui_source) {
    const id = `photo:${Date.now().toString(36)}`;
    const dated = `Photo color, ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    })}`;
    setWishlist(prev => [...prev, {
      photo: true,
      brand: id,
      product: '',
      shade: dated,
      dated,
      hex
    }]);
    window.gtag?.('event', 'photo_color_save', {
      hex,
      ui_source
    });
    return id;
  }
  function removePhotoColor(id, ui_source) {
    setWishlist(prev => prev.filter(p => p.brand !== id));
    window.gtag?.('event', 'photo_color_unsave', {
      ui_source
    });
  }
  // A color read off a photo on the color chart is saved without asking: the photo isn't kept, so losing the
  // color would mean uploading it again. One already saved from a photo isn't added twice.
  function keepChartPhoto(hex) {
    const had = wishlist.find(p => p.photo && p.hex === hex);
    return had ? {
      id: had.brand,
      hex,
      existed: true
    } : {
      id: savePhotoColor(hex, 'chart_photo'),
      hex,
      existed: false
    };
  }
  function togglePhotoSave(i) {
    const pick = photoPicks[i];
    const change = to => setPhotoPicks(prev => prev.map((x, k) => k === i ? {
      ...x,
      ...to
    } : x));
    if (photoSaved(pick)) {
      removePhotoColor(pick.saveId, 'photo_match');
      change({
        saveId: null,
        name: ''
      });
      return;
    }
    change({
      saveId: savePhotoColor(pick.hex, 'photo_match'),
      name: ''
    });
  }
  function namePhotoSave(i, text) {
    setPhotoPicks(prev => prev.map((x, k) => k === i ? {
      ...x,
      name: text
    } : x));
    setWishlist(prev => prev.map(p => p.brand === photoPicks[i].saveId ? {
      ...p,
      shade: text.trim() || p.dated
    } : p));
  }
  function listSeed(p) {
    return {
      id: '__list__',
      name: `Similar to ${favShade(p)}`,
      hex: p.hex,
      sourceKey: `${p.brand}|${p.shade}`,
      item: p
    };
  }
  function toggleWishlist(product) {
    const productKey = `${product.brand}|${product.shade}`;
    if (!wishlist.some(p => `${p.brand}|${p.shade}` === productKey)) {
      // First heart ever: open My Favorites with the new row glowing, so the
      // visitor learns where saved shades go. Not while a shared list is open.
      let seen = true;
      try {
        seen = !!localStorage.getItem('lipstick-heart-intro');
        localStorage.setItem('lipstick-heart-intro', '1');
      } catch {}
      if (!seen && wishlist.length === 0 && !sharedListKeys) {
        window.gtag?.('event', 'first_heart_intro');
        setFirstHeartKey(productKey);
        // a beat, so the heart is seen filling in before the panel covers it
        setTimeout(() => setShowWishlist(true), 350);
      }
    }
    setWishlist(prev => {
      const key = p => `${p.brand}|${p.shade}`;
      const exists = prev.some(p => key(p) === key(product));
      if (exists) {
        window.gtag?.('event', 'remove_from_wishlist', {
          brand: product.brand,
          shade: product.shade
        });
        return prev.filter(p => key(p) !== key(product));
      }
      window.gtag?.('event', 'add_to_wishlist', {
        brand: product.brand,
        shade: product.shade
      });
      return [...prev, {
        brand: product.brand,
        product: product.product,
        shade: product.shade,
        finish: product.finish,
        hex: product.hex
      }];
    });
  }
  const [tweaks, setTweaksState] = useState(/*EDITMODE-BEGIN*/{
    "maxDeltaE": 1.75,
    "accentColor": "#C87890"
  } /*EDITMODE-END*/);
  function setTweak(key, val) {
    const next = {
      ...tweaks,
      [key]: val
    };
    setTweaksState(next);
    window.parent.postMessage({
      type: '__edit_mode_set_keys',
      edits: next
    }, '*');
  }
  useEffect(() => {
    window.addEventListener('message', e => {
      if (e.data?.type === '__activate_edit_mode') setShowTweaks(true);
      if (e.data?.type === '__deactivate_edit_mode') setShowTweaks(false);
    });
    window.parent.postMessage({
      type: '__edit_mode_available'
    }, '*');
  }, []);

  // Push photo-sampled color into selection so the table/filters/wishlist all just work
  React.useEffect(() => {
    if (mode !== 'photo') return;
    if (photoAll) {
      const light = [...photoTaken].sort((a, b) => hexToLab(b.hex)[0] - hexToLab(a.hex)[0]);
      setSelectedColor({
        id: '__photo__',
        name: light.length === 2 ? 'Both samples' : `All ${light.length} samples`,
        hex: light[0].hex,
        samples: light
      });
    } else if (photoOne) {
      const only = photoTaken.length === 1 ? 'Your photo' : photoOne.label;
      setSelectedColor({
        id: '__photo__',
        name: only,
        label: only,
        hex: photoOne.hex,
        shades: photoOne.shades
      });
    } else {
      setSelectedColor(null);
    }
  }, [photoKey, photoAll, photoOne?.i, mode]);

  // Same plumbing for the hex-picker mode
  // A ?color= link sets hexHex on load: ui_source tells those apart from presses of the results button
  // The results the chart opens with aren't a request, so they send no event
  const hexFromLink = React.useRef(!!linkedHex),
    hexOpening = React.useRef(!linkedHex && !!hexHex),
    hexLive = React.useRef(false);
  React.useEffect(() => {
    if (mode !== 'hex') return;
    if (hexHex) {
      setSelectedColor({
        id: '__hex__',
        name: describeColor(...hexToLab(hexHex)),
        hex: hexHex
      });
      // hexHex only changes when results are asked for, so this counts those requests, not map moves (shade_explore)
      // ui_source 'live': the desktop results updating after the dot stopped
      if (!hexOpening.current) window.gtag?.('event', 'select_color', {
        method: 'hex',
        hex: hexHex,
        ui_source: hexFromLink.current ? 'shared_link' : hexLive.current ? 'live' : 'button'
      });
      hexFromLink.current = false;
      hexOpening.current = false;
      hexLive.current = false;
    } else {
      setSelectedColor(null);
    }
  }, [hexHex, mode]);

  // Dupe mode: seed selectedColor from a picked product, excluding that product from matches
  React.useEffect(() => {
    if (mode !== 'dupe') return;
    if (dupeProduct) {
      setSelectedColor({
        id: '__dupe__',
        name: `Similar to ${titleCase(dupeProduct.shade)}`,
        hex: dupeProduct.hex,
        sourceKey: `${dupeProduct.brand}|${dupeProduct.shade}`,
        auto: dupeFromBack.current
      });
      if (!dupeFromBack.current) window.gtag?.('event', 'select_color', {
        method: 'dupe',
        hex: dupeProduct.hex,
        brand: dupeProduct.brand,
        shade: dupeProduct.shade
      });
      dupeFromBack.current = false;
    } else {
      setSelectedColor(null);
    }
  }, [dupeProduct, mode]);
  const colors = LIPSTICK_DATA;

  // Set between finding the link's product and showing it, so the address isn't cleared in between
  const dupeLinkPending = React.useRef(false);
  // Shared dupe link: the product can only be looked up once the catalogue is in
  useEffect(() => {
    if (!dataReady || initialLink?.type !== 'dupe' || !initialLink.brand || mode !== 'dupe') return;
    const p = findProduct(initialLink.brand, initialLink.shade);
    if (p) {
      dupeLinkPending.current = true;
      setDupeProduct(p);
    } else window.gtag?.('event', 'shared_link_not_found', {
      link_type: 'dupe',
      brand: initialLink.brand,
      shade: initialLink.shade
    });
  }, [dataReady]);
  const sharedList = React.useMemo(() => {
    if (!sharedListKeys || !dataReady) return null;
    const items = [];
    for (const k of sharedListKeys) {
      const p = findProduct(k.brand, k.shade);
      if (p && !items.some(q => q.brand === p.brand && q.shade === p.shade)) {
        items.push({
          brand: p.brand,
          product: p.product,
          shade: p.shade,
          finish: p.finish,
          hex: p.hex
        });
      }
    }
    return {
      items,
      missing: sharedListKeys.length - items.length
    };
  }, [sharedListKeys, dataReady]);
  function saveSharedList() {
    const key = p => `${p.brand}|${p.shade}`;
    setWishlist(prev => {
      const have = new Set(prev.map(key));
      const add = sharedList.items.filter(p => !have.has(key(p)));
      window.gtag?.('event', 'save_shared_list', {
        item_count: add.length
      });
      return [...prev, ...add];
    });
  }

  // Custom color: the pick on the map, and (shortly after it stops moving) how many matches it has
  const draftCol = React.useMemo(() => draftColor(hexDraft), [hexDraft]);
  useEffect(() => {
    if (mode !== 'hex' || !dataReady) return;
    const t = setTimeout(() => setShadeInfo(shadeMatchInfo(draftCol.hex, tweaks.maxDeltaE)), 60);
    return () => clearTimeout(t);
  }, [draftCol.hex, mode, dataReady, tweaks.maxDeltaE]);
  // The chart opens on CHART_OPENING, and on phones most visitors ask for its results first. Their photos come from
  // two dozen retailer hosts and only start after a lookup of their URLs, so while the pick is
  // still the opening red, look those up and load the first few photos ahead of the click.
  useEffect(() => {
    if (mode !== 'hex' || !dataReady || hexHex || chartPrefetched) return;
    if (draftCol.hex !== openingHex) return;
    const run = async () => {
      chartPrefetched = true;
      const list = chartMatches(draftCol.hex, tweaks.maxDeltaE).filter(p => !p.discontinued);
      await window.requestLipstickImages?.(list);
      list.map(getProductImage).filter(Boolean).slice(0, PREFETCH_PHOTOS).forEach(url => {
        new Image().src = sizedImageUrl(url, 400);
      }); // ProductThumb's photoPx
    };
    if (window.requestIdleCallback) {
      const id = requestIdleCallback(run, {
        timeout: 1500
      });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(run, 300);
    return () => clearTimeout(t);
  }, [draftCol.hex, mode, dataReady, hexHex, tweaks.maxDeltaE]);
  // The pick goes in the URL as ?color= once the visitor has made one (or opened a link to one), so it
  // can be shared before results are asked for; written once the dot stops, as browsers limit how often it can change
  const [chartPicked, setChartPicked] = useState(!!linkedHex || !!nearbyLink);
  // Set once the visitor moves the dot themselves (links and Favorites open where they point, results as they were)
  const [chartMoved, setChartMoved] = useState(false);
  const [chartLinkHex, setChartLinkHex] = useState(linkedHex);
  useEffect(() => {
    if (mode !== 'hex' || !chartPicked) return;
    const t = setTimeout(() => setChartLinkHex(draftCol.hex), 400);
    return () => clearTimeout(t);
  }, [draftCol.hex, mode, chartPicked]);
  // Moving the dot starts over: the results (and their filters) belong to the last color asked for
  // A pick made in the map's close-up is a step: it keeps hexOrigin, the color chosen before zooming, for "Return to"
  // On desktop the results instead follow the dot (below), keeping their filters.
  function changeHexDraft(next, step) {
    setHexDraft(next);
    setChartPicked(true);
    setChartMoved(true);
    if (step !== true) setHexOrigin(next);
    if (hexHex && !chartWide()) {
      setHexHex(null);
      setFilterParams([]);
    }
  }
  // How many results a step lighter and a step deeper than the dot have: on the card's results line on desktop,
  // and under the phone's results sheet header (ShadeSheet). Counted once the dot stops, since each count goes
  // through the catalogue as the button's does.
  const [chartDepth, setChartDepth] = useState(null); // { hex, steps }
  useEffect(() => {
    if (mode !== 'hex' || !dataReady) return;
    const hex = draftCol.hex;
    const t = setTimeout(() => setChartDepth({
      hex,
      steps: chartDepthSteps(hex, tweaks.maxDeltaE)
    }), 200);
    return () => clearTimeout(t);
  }, [draftCol.hex, mode, dataReady, tweaks.maxDeltaE]);
  // The counts make the depth bar glow briefly (.bar-nudge in index.html), bringing it into view if it's away:
  // into the window on desktop, and on a phone into the part above the results sheet (bottom, its top edge)
  function showDepthBar(side, layout = 'desktop', bottom = window.innerHeight) {
    const el = document.getElementById('chart-bar-depth');
    if (!el) return;
    window.gtag?.('event', 'chart_depth_more', {
      action: 'show_bar',
      side,
      layout
    });
    // A jump, not a smooth scroll, so the glow isn't over before the bar arrives
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > bottom) window.scrollBy({
      top: (r.top + r.bottom) / 2 - bottom / 2,
      behavior: 'auto'
    });
    el.classList.remove('bar-nudge');
    void el.offsetWidth;
    el.classList.add('bar-nudge');
    clearTimeout(showDepthBar.t);
    showDepthBar.t = setTimeout(() => el.classList.remove('bar-nudge'), 3000);
  }
  const depthFor = hex => mode === 'hex' && chartDepth && chartDepth.hex === hex && chartDepth.steps.length ? {
    steps: chartDepth.steps,
    onShowBar: showDepthBar
  } : null;
  const cardDepth = depthFor(draftCol.hex),
    sheetDepth = depthFor(hexHex);
  // Desktop: once the visitor has moved the dot, the results beside the map follow it with no button press
  // (a pick with no close matches clears them and the card offers the nearest). A click (chip, map tap) updates
  // them at once; while a mouse button is held (dragging the dot or the depth bar) they wait for its release,
  // and keyboard steps wait CHART_LIVE_MS so held arrow keys don't redraw the results at every step.
  const chartHeld = React.useRef(false);
  const [chartReleased, setChartReleased] = useState(0);
  useEffect(() => {
    if (mode !== 'hex') return;
    const down = () => {
      chartHeld.current = true;
      chartKeyStep.current = false;
    };
    const key = () => {
      chartKeyStep.current = true;
    };
    window.addEventListener('keydown', key, true);
    const up = () => {
      if (chartHeld.current) {
        chartHeld.current = false;
        setChartReleased(n => n + 1);
      }
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [mode]);
  const chartKeyStep = React.useRef(false);
  useEffect(() => {
    if (mode !== 'hex' || !chartMoved || !chartWide() || !dataReady || draftCol.hex === hexHex || chartHeld.current) return;
    const t = setTimeout(() => {
      const none = shadeSummary(shadeMatchInfo(draftCol.hex, tweaks.maxDeltaE)).noMatch;
      hexLive.current = !none;
      setHexHex(none ? null : draftCol.hex);
    }, chartKeyStep.current ? CHART_LIVE_MS : 0);
    return () => clearTimeout(t);
  }, [draftCol.hex, mode, chartMoved, hexHex, dataReady, chartReleased, tweaks.maxDeltaE]);
  // A hex code entered in the Hex row: the dot moves there and its matches open, no second press
  function showHexResults(hex) {
    const d = draftFromLab(hexToLab(hex));
    changeHexDraft(d);
    setShadeZoom(null);
    setHexHex(draftColor(d).hex);
  }
  // Closing the results sheet (stacked layout) starts over the same way, and hands focus back to the bar's button
  function closeShadeResults() {
    setHexHex(null);
    setFilterParams([]);
    setTimeout(() => document.getElementById('shade-bar-cta')?.focus({
      preventScroll: true
    }), 50);
  }
  // From Favorites → the color chart, zoomed into the shades around a saved one
  // (and from the Dupe Finder's picked lipstick)
  function exploreOnChart(hex, source = 'favorites_explore') {
    const d = draftFromLab(hexToLab(hex)),
      c = draftColor(d);
    switchMode('hex', source);
    // No results yet, as with the shade pages' "Nearby shades" link: on desktop the chart's opening results
    // may still be loaded from when the page opened, and would show under the new color
    setHexHex(null);
    setHexDraft(d);
    setHexOrigin(d);
    setShadeZoom({
      a: c.a,
      b: c.b
    });
    setChartPicked(true);
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }
  const jumpToNearestShade = () => {
    if (shadeInfo?.nearest) {
      trackExplore('jump_nearest');
      changeHexDraft(draftFromLab(shadeInfo.nearest.lab));
    }
  };

  // Tonal strip — 5-step ramp (2 lighter, anchor, 2 deeper) for every entry point
  // except Custom color, which has its own depth bar.
  const toneRamp = React.useMemo(() => {
    if (!selectedColor || selectedColor.samples || mode === 'hex') return null;
    const base = generateToneSteps(selectedColor.hex, 2, 13, selectedColor.name || 'This shade');
    const ramp = base.ramp.map((step, i) => ({
      ...step,
      hasMatch: i === base.anchorIdx || nearestProductDistance(step.hex) <= NO_MATCH_DELTA_E
    }));
    return {
      ...base,
      ramp
    };
  }, [selectedColor?.id, selectedColor?.hex, !!selectedColor?.samples, mode, dataReady]);
  // A wheel or Photo match link's step is used once, after the catalogue loads (until then no step counts as having lipsticks)
  const linkStep = React.useRef(initialLink?.step || 0);
  React.useEffect(() => {
    let i = toneRamp ? toneRamp.anchorIdx : null;
    if (toneRamp && linkStep.current && dataReady) {
      const want = toneRamp.anchorIdx + linkStep.current;
      if (toneRamp.ramp[want]?.hasMatch) i = want;
      linkStep.current = 0;
    }
    setToneIdx(i);
  }, [toneRamp]);
  function handleToneIdxChange(i) {
    setToneIdx(prev => {
      if (prev === i || !toneRamp) return i;
      const step = toneRamp.ramp[i];
      window.gtag?.('event', 'select_color', {
        method: 'tone_adjust',
        ui_source: mode,
        hex: step.hex,
        name: step.name
      });
      return i;
    });
  }
  const onAnchor = !toneRamp || toneIdx == null || toneIdx === toneRamp.anchorIdx;
  const effectiveColor = selectedColor && toneRamp && !onAnchor ? {
    ...selectedColor,
    hex: toneRamp.ramp[toneIdx].hex,
    name: toneRamp.ramp[toneIdx].name
  } : selectedColor;
  React.useEffect(() => {
    if (!effectiveColor || !resultsRef.current) return;
    // Custom color opens its results in a sheet and scrolls the map into view itself (ShadeExplorer)
    if (window.innerWidth > 900 || mode === 'hex') return;
    // A pick made for the visitor on opening From Favorites leaves the saved shades in view, and Back
    // to another tool leaves the page where it was
    if (effectiveColor.auto) return;
    // On a photo people tap around before they're happy: its "See matches" button goes to the results
    if (mode === 'photo') return;
    const timer = setTimeout(() => {
      resultsRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [effectiveColor?.id, effectiveColor?.hex]);

  // The address of what's on screen
  function viewUrl() {
    const q = new URLSearchParams();
    if (sharedListKeys) sharedListKeys.forEach(k => q.append('item', `${k.brand}|${k.shade}`));else if (mode === 'dupe' && dupeProduct) {
      q.set('brand', dupeProduct.brand);
      q.set('dupe', dupeProduct.shade);
    } else if (mode === 'dupe' && (!dataReady || dupeLinkPending.current) && initialLink?.type === 'dupe') {
      q.set('brand', initialLink.brand);
      q.set('dupe', initialLink.shade);
    } else if (mode === 'list') {
      q.set('mode', 'favorites');
      if (selectedColor?.item) q.set('pick', selectedColor.sourceKey);
    } else if (mode === 'photo') {
      if (photoTaken.length) q.set('samples', photoLink(photoPicks));
      if (photoTaken.length > 1 && !photoAll) q.set('show', photoOne.i + 1);
      // (a link's own step waits in linkStep until the catalogue loads)
      const step = linkStep.current || (onAnchor ? 0 : toneIdx - toneRamp.anchorIdx);
      if (photoTaken.length && step) q.set('step', step);
    }
    // (the chart's opening results stay out of the URL until the visitor picks a color)
    else if (mode !== 'dupe' && effectiveColor && (mode !== 'hex' || chartPicked)) q.set('color', effectiveColor.hex.slice(1).toLowerCase());else if (mode === 'hex' && chartPicked && chartLinkHex) q.set('color', chartLinkHex.slice(1).toLowerCase());
    if (q.has('color') || q.has('samples') || q.has('dupe') || q.has('pick')) filterParams.forEach(([k, v]) => q.append(k, v));
    if (mode === 'hex' && CHART_WIDE && q.has('color')) q.set('range', 'wide');
    const search = q.toString() ? `?${q}` : '';
    const path = MODE_PAGES[mode]?.path || '/';
    return {
      q,
      path,
      url: path + search + window.location.hash
    };
  }

  // Mirror what's on screen in the URL so it can be copied and shared
  useEffect(() => {
    if (dupeProduct || mode !== 'dupe') dupeLinkPending.current = false;
    const {
      q,
      path,
      url
    } = viewUrl();
    const write = () => {
      // Compared decoded: links write a space as %20 and URLSearchParams as +, and rewriting one to the
      // other looks like a redirect to Google
      const same = new URLSearchParams(window.location.search).toString() === q.toString();
      // What Back needs and the address doesn't say: the wheel color behind a lighter or deeper step, and
      // the color whose results the chart has open
      const was = history.state || {};
      const kept = mode === 'wheel' && selectedColor ? {
        mode,
        pick: selectedColor.id,
        step: onAnchor ? 0 : toneIdx - toneRamp.anchorIdx
      } : mode === 'hex' ? {
        mode,
        results: hexHex
      } : null;
      const sameKept = !kept || Object.keys(kept).every(k => was[k] === kept[k]);
      if (!same || !sameKept || path !== window.location.pathname) history.replaceState(kept || history.state, '', url);
    };
    backNav.syncUrl = write;
    // A change of tool is a new history entry (not when Back or Forward brought us here: that entry exists)
    const newTool = mode !== urlMode.current && !fromPop.current;
    urlMode.current = mode;
    fromPop.current = false;
    const push = () => history.pushState({
      mode
    }, '', url);
    let wait;
    // Photo match waits for a pause: dragging the circle's size changes the shades at every step, and Safari
    // refuses more than 100 address changes in 30 seconds
    if (!newTool) {
      if (mode === 'photo') wait = setTimeout(write, 300);else write();
    } else if (backNav.leaving || backNav.skip) backNav.afterLeave = push; // a panel closed by the same click goes first
    else push();
    document.title = MODE_PAGES[mode]?.title || HOME_TITLE;
    return () => clearTimeout(wait);
  }, [sharedListKeys, mode, dupeProduct, effectiveColor?.hex, photoKey, photoView, toneIdx, selectedColor?.sourceKey, dataReady, filterParams, chartPicked, chartLinkHex, hexHex]);

  // Back or Forward onto another tool's entry: show that tool with what its address (and entry) says was
  // picked, and its filters. None of it is a new pick, so it sends no select_color.
  const [firstMode] = useState(mode);
  const urlMode = React.useRef(mode),
    fromPop = React.useRef(false);
  useEffect(() => {
    backNav.onTool = e => {
      const next = e.state?.mode || Object.keys(MODE_PAGES).find(m => window.location.pathname.startsWith(MODE_PAGES[m].path)) || firstMode;
      if (next === urlMode.current) return;
      fromPop.current = true;
      carriedPhoto.current = null;
      const link = parseSharedLink(window.location.search);
      let color = null,
        dupe = null,
        picks = null,
        results = null,
        step = 0;
      if (next === 'dupe' && link?.type === 'dupe' && link.brand) dupe = findProduct(link.brand, link.shade);else if (next === 'wheel' && link?.type === 'color') {
        // On a lighter or deeper step the address has the step's color, so the entry's pick comes first
        color = LIPSTICK_DATA.find(c => c.id === e.state?.pick) || LIPSTICK_DATA.find(c => c.hex.toLowerCase() === link.hex) || null;
        step = color && e.state?.step || 0;
      } else if (next === 'list' && link?.type === 'favorites' && link.pick) {
        const saved = wishlist.find(p => p.brand === link.pick.brand && p.shade === link.pick.shade) || wishlist[wishlist.length - 1];
        color = saved ? listSeed(saved) : null;
      } else if (next === 'photo' && link?.type === 'photo') {
        // The photo itself isn't kept. Colors saved from it get their hearts and names back
        picks = link.picks.map(x => {
          const saved = x && wishlist.find(p => p.photo && p.hex.toLowerCase() === x.hex);
          return saved ? {
            ...x,
            saveId: saved.brand,
            name: saved.shade === saved.dated ? '' : saved.shade
          } : x;
        });
        step = link.step;
      } else if (next === 'hex') {
        // Stacked, the results would cover the map, so there only the dot comes back
        results = chartWide() && e.state?.results || null;
        const hex = link?.type === 'color' ? link.hex : results;
        if (hex) {
          setChartPicked(link?.type === 'color');
          setChartLinkHex(hex);
          if (hex.toLowerCase() !== draftCol.hex.toLowerCase()) {
            const d = draftFromLab(hexToLab(hex));
            setHexDraft(d);
            setHexOrigin(d);
            setShadeZoom(null);
          }
        }
      }
      const filters = color || dupe || picks || results ? filterParamsFrom(window.location.search) : [];
      nextFilters.current = filters;
      dupeFromBack.current = !!dupe;
      if (results) hexOpening.current = true;
      linkStep.current = step;
      setMode(next);
      setSelectedColor(color && {
        ...color,
        auto: true
      });
      setDupeProduct(dupe);
      setHexHex(results);
      setFilterParams(filters);
      clearPhoto();
      if (picks) {
        setPhotoPicks(picks);
        setPhotoView(link.show);
      }
    };
    return () => {
      backNav.onTool = null;
    };
  });

  // Photo match: each sample's matches, and all of them in one list, each lipstick once (with the distance
  // to the sample it's closest to) plus those between them, lightest to darkest. A sample's matches are kept while the others move.
  const sampleBands = React.useRef(new Map());
  const photoSets = React.useMemo(() => {
    if (mode !== 'photo' || !dataReady || photoTaken.length < 2) return null;
    const was = sampleBands.current,
      bands = new Map();
    photoTaken.forEach(x => {
      const had = was.get(x.hex);
      if (had && `${had.shades}` === `${x.shades}`) return bands.set(x.hex, had);
      const close = getClosestColors(x.hex, 2000),
        reach = bandCut(close[0]?.distance ?? 0, tweaks.maxDeltaE, null) + BETWEEN.REACH;
      bands.set(x.hex, {
        shades: x.shades,
        lab: hexToLab(x.hex),
        band: photoMatches(x.shades),
        wide: close.filter(p => p.distance <= reach)
      });
    });
    sampleBands.current = bands;
    const all = new Map();
    const add = (p, i) => {
      const key = `${p.brand}|${p.product}|${p.shade}|${p.hex}`,
        had = all.get(key);
      if (!had || p.distance < had.distance) all.set(key, {
        ...p,
        near: i
      });
    };
    photoTaken.forEach(x => bands.get(x.hex).band.forEach(p => add(p, x.i)));
    betweenMatches([...bands.values()]).forEach(p => photoTaken.forEach(x => add({
      ...p,
      distance: deltaE(bands.get(x.hex).lab, p.lab),
      from: x.hex
    }, x.i)));
    return {
      one: photoTaken.map(x => bands.get(x.hex).band),
      all: [...all.values()].sort((a, b) => b.lab[0] - a.lab[0])
    };
  }, [photoKey, mode, dataReady, tweaks.maxDeltaE]);
  const photoChips = photoSets && [{
    key: 'all',
    label: photoTaken.length === 2 ? 'Both' : `All ${photoTaken.length}`,
    on: photoAll,
    matches: photoSets.all,
    bg: stripes([...photoTaken].sort((a, b) => hexToLab(b.hex)[0] - hexToLab(a.hex)[0]))
  }, ...photoTaken.map((x, k) => ({
    key: x.i,
    label: x.label,
    on: photoOne?.i === x.i,
    matches: photoSets.one[k],
    bg: x.hex
  }))];
  const matches = React.useMemo(() => {
    if (!selectedColor || !dataReady) return [];
    if (selectedColor.samples) return photoSets?.all || [];
    const hex = toneRamp && toneIdx != null && !onAnchor ? toneRamp.ramp[toneIdx].hex : selectedColor.hex;
    // Custom color and the wheel (Onyx): every black lipstick answers a black pick, closest first
    if (mode === 'hex') return chartMatches(hex, tweaks.maxDeltaE);
    if (mode === 'photo' && onAnchor && selectedColor.shades) return photoMatches(selectedColor.shades);
    const target = hexToLab(hex);
    if (mode === 'wheel' && isBlackLab(target)) return blackMatches(target);
    const candidates = getClosestColors(hex, 500).filter(p => !selectedColor.sourceKey || `${p.brand}|${p.shade}` !== selectedColor.sourceKey);
    if (mode === 'wheel') return wheelMatches(candidates, selectedColor.radius);
    if (mode === 'dupe') return matchBand(candidates, DUPE_DELTA_E, null);
    return matchBand(candidates, tweaks.maxDeltaE, null);
  }, [selectedColor, toneRamp, toneIdx, tweaks.maxDeltaE, dataReady, mode, photoSets]);
  // matches: array of real products with .hex .brand .product .shade .finish .retailer .distance
  function togglePin(product) {
    setPinnedItems(prev => {
      const key = p => `${p.brand}|${p.shade}`;
      const exists = prev.some(p => key(p) === key(product));
      if (exists) return prev.filter(p => key(p) !== key(product));
      if (prev.length >= MAX_COMPARE) return prev;
      window.gtag?.('event', 'pin_item', {
        brand: product.brand,
        shade: product.shade
      });
      return [...prev, product];
    });
  }

  // Color wheel is now the only palette style

  if (dataStatus === 'error') return /*#__PURE__*/React.createElement(DataLoadError, null);

  // Custom color shows its pick on the card above the results, so they skip their own color header
  const resultsEl = selectedColor && !dataReady ? /*#__PURE__*/React.createElement(CatalogueLoading, null) : /*#__PURE__*/React.createElement(ResultsTable, {
    selectedColor: effectiveColor,
    matches: matches,
    totalProducts: REAL_PRODUCTS.length,
    pinnedItems: pinnedItems,
    togglePin: togglePin,
    wishlist: wishlist,
    toggleWishlist: toggleWishlist,
    toneRamp: toneRamp,
    toneIdx: toneIdx,
    setToneIdx: handleToneIdxChange,
    initialFilterParams: filterParams,
    presetFilters: nextFilters,
    onFiltersChange: setFilterParams,
    hideHeader: mode === 'hex' || mode === 'photo',
    hideMatch: mode === 'wheel',
    keepFilters: mode === 'wheel',
    onCount: mode === 'photo' ? setPhotoCount : null,
    linkUrl: mode === 'photo' ? () => window.location.origin + viewUrl().url : null,
    photoChips: photoChips,
    onPhotoChip: k => {
      setPhotoView(k);
      window.gtag?.('event', 'photo_results_view', {
        view: k === 'all' ? 'all' : `sample_${k + 1}`
      });
    }
  });
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      zIndex: 1
    }
  }, /*#__PURE__*/React.createElement("header", {
    className: "app-header",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      borderBottom: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontWeight: 500,
      fontSize: 13,
      letterSpacing: '0.16em',
      textTransform: 'uppercase',
      color: 'var(--espresso)'
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: "/",
    "aria-current": mode === 'landing' ? 'page' : undefined,
    onClick: e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (mode !== 'landing') {
        switchMode('landing', 'title');
        window.scrollTo({
          top: 0
        });
      }
    },
    onMouseEnter: e => {
      e.currentTarget.style.color = 'var(--espresso-mid)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.color = 'inherit';
    },
    style: {
      display: 'inline-block',
      padding: '8px 0',
      margin: '-8px 0',
      color: 'inherit',
      textDecoration: 'none',
      transition: 'color 0.15s'
    }
  }, "Lipstick Color Finder")), /*#__PURE__*/React.createElement("span", {
    className: "header-product-count",
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.02em'
    }
  }, "\xB7 Over 24,000 lip products"), /*#__PURE__*/React.createElement("div", {
    className: "header-actions",
    style: {
      marginLeft: 'auto',
      display: 'flex',
      alignItems: 'center',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: "/guides/",
    className: "header-how-it-works",
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target: 'guides',
      location: 'header'
    }),
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 16px',
      borderRadius: 24,
      border: '1.5px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      textDecoration: 'none',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s'
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--blush)';
      e.currentTarget.style.color = 'var(--blush-deep)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
      e.currentTarget.style.color = 'var(--espresso)';
    }
  }, "Guides", /*#__PURE__*/React.createElement(GuidesNewTag, null)), /*#__PURE__*/React.createElement("a", {
    href: "/about/",
    className: "header-how-it-works",
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target: 'about',
      location: 'header'
    }),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 16px',
      borderRadius: 24,
      border: '1.5px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      textDecoration: 'none',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s'
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--blush)';
      e.currentTarget.style.color = 'var(--blush-deep)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
      e.currentTarget.style.color = 'var(--espresso)';
    }
  }, "How it works"), /*#__PURE__*/React.createElement("button", {
    className: "header-fav",
    onClick: () => setShowWishlist(true),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 16px',
      borderRadius: 24,
      border: '1.5px solid var(--border)',
      background: '#fff',
      color: 'var(--espresso)',
      cursor: 'pointer',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      transition: 'all 0.15s'
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--blush)';
      e.currentTarget.style.color = 'var(--blush-deep)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
      e.currentTarget.style.color = 'var(--espresso)';
    }
  }, /*#__PURE__*/React.createElement("svg", {
    "aria-hidden": "true",
    width: "14",
    height: "14",
    viewBox: "0 0 24 24",
    style: {
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    fill: "var(--blush-deep)",
    d: "M12 21s-7.8-4.8-9.7-9.6C.9 7.9 3.1 4 7 4c2.2 0 3.8 1.2 5 3 1.2-1.8 2.8-3 5-3 3.9 0 6.1 3.9 4.7 7.4C19.8 16.2 12 21 12 21z"
  })), " My Favorites", wishlist.length > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: 'var(--blush-deep)',
      color: '#fff',
      fontSize: 10,
      padding: '1px 7px',
      borderRadius: 20,
      marginLeft: 2
    }
  }, wishlist.length))), /*#__PURE__*/React.createElement("nav", {
    className: "header-mobile-links",
    "aria-label": "Pages"
  }, [['/guides/', 'Guides', 'guides'], ['/about/', 'How it works', 'about']].map(([href, label, target]) => /*#__PURE__*/React.createElement("a", {
    key: target,
    href: href,
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target,
      location: 'header'
    }),
    style: {
      position: 'relative',
      color: 'var(--espresso-mid)',
      textDecoration: 'none',
      fontFamily: 'Hanken Grotesk',
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      borderBottom: '1px solid var(--border)',
      paddingBottom: 2
    }
  }, label, target === 'guides' && /*#__PURE__*/React.createElement(GuidesNewTag, {
    top: -3,
    right: -12
  }))))), mode === 'landing' ? /*#__PURE__*/React.createElement("main", {
    className: "landing-main"
  }, /*#__PURE__*/React.createElement(Landing, {
    onPick: id => switchMode(id, 'landing')
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "mode-bar",
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      background: 'var(--cream-dark)',
      borderBottom: '1px solid var(--border)'
    }
  }, [{
    id: 'wheel',
    label: 'Color wheel'
  }, {
    id: 'dupe',
    label: 'Dupe finder'
  }, {
    id: 'photo',
    label: 'Upload photo'
  }, {
    id: 'hex',
    label: 'Color chart'
  }, ...(wishlist.length > 0 ? [{
    id: 'list',
    label: 'From Favorites'
  }] : [])].map(t => {
    const active = mode === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      className: "mode-tab",
      onClick: () => switchMode(t.id),
      style: {
        fontFamily: 'Hanken Grotesk',
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        flexShrink: 0,
        textAlign: 'left',
        background: active ? '#fff' : 'transparent',
        border: 'none',
        borderBottom: `2px solid ${active ? 'var(--blush)' : 'transparent'}`,
        padding: '14px 20px 12px',
        cursor: 'pointer',
        transition: 'background 0.15s'
      },
      onMouseEnter: e => {
        if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.5)';
      },
      onMouseLeave: e => {
        if (!active) e.currentTarget.style.background = 'transparent';
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "mode-tab-icon",
      style: {
        width: 30,
        height: 30,
        borderRadius: '50%',
        flexShrink: 0,
        background: 'rgba(200,120,144,0.10)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: active ? 'var(--blush-deep)' : 'var(--text-muted)'
      }
    }, MODE_ICONS[t.id](22)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14.5,
        color: active ? 'var(--espresso)' : 'var(--text-body)',
        whiteSpace: 'nowrap'
      }
    }, t.label));
  })), /*#__PURE__*/React.createElement("main", {
    className: "app-main",
    style: {
      paddingBottom: pinnedItems.length > 0 ? 190 : undefined,
      transition: 'padding-bottom 0.35s ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: mode === 'hex' ? 'shade-top' : 'palette-col'
  }, mode === 'wheel' ? /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement(ColorWheel, {
    colors: colors,
    selectedId: selectedColor?.id,
    onSelect: c => {
      setSelectedColor(c);
      window.gtag?.('event', 'select_color', {
        method: 'wheel',
        hex: c.hex,
        name: c.name
      });
    },
    hoveredId: hoveredId,
    onHover: setHoveredId
  })) : mode === 'photo' ? /*#__PURE__*/React.createElement(PhotoPicker, {
    initialSrc: carriedPhoto.current,
    samples: photoPicks.map(x => x && {
      hex: x.hex,
      saved: photoSaved(x),
      name: x.name
    }),
    active: photoSlot,
    onActive: chooseSlot,
    onSample: takeSample,
    onClear: clearPhoto,
    onSave: togglePhotoSave,
    onName: namePhotoSave,
    matchCount: photoCount,
    onSeeResults: () => resultsRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  }) : mode === 'hex' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "shade-picker"
  }, /*#__PURE__*/React.createElement(ShadeExplorer, {
    draft: hexDraft,
    color: draftCol,
    origin: hexOrigin,
    zoom: shadeZoom,
    onZoom: setShadeZoom,
    onStep: d => changeHexDraft(d, true),
    info: shadeInfo,
    committed: !!hexHex,
    pinned: pinnedItems.length > 0,
    onDraft: changeHexDraft,
    onCommit: () => setHexHex(draftCol.hex),
    onJump: jumpToNearestShade,
    linkHex: initialLink?.type === 'color' && !initialWheelColor && !nearbyLink ? initialLink.hex : null,
    onHex: showHexResults,
    wishlist: wishlist,
    dataReady: dataReady,
    onKeepPhoto: keepChartPhoto,
    onRemovePhoto: id => removePhotoColor(id, 'chart_photo'),
    onPhotoMatch: src => {
      switchMode('photo', 'chart_photo', src);
      // After the closed panel's history entry is gone, which puts the old scroll back: the top, or on phones the photo
      setTimeout(() => window.innerWidth > 900 ? window.scrollTo({
        top: 0
      }) : document.querySelector('.photo-picker > div')?.scrollIntoView({
        block: 'start',
        behavior: 'instant'
      }), 150);
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "shade-side"
  }, /*#__PURE__*/React.createElement("div", {
    className: "results-empty-state"
  }, /*#__PURE__*/React.createElement(ShadeCard, {
    color: draftCol,
    info: shadeInfo,
    committed: !!hexHex || chartMoved,
    onCommit: () => setHexHex(draftCol.hex),
    onJump: jumpToNearestShade,
    onDraft: changeHexDraft,
    origin: hexOrigin,
    zoom: shadeZoom,
    onZoom: setShadeZoom,
    depth: cardDepth
  })), hexHex && /*#__PURE__*/React.createElement(ShadeSheet, {
    color: draftCol,
    info: shadeInfo,
    pinned: pinnedItems.length > 0,
    pending: draftCol.hex !== hexHex,
    depth: sheetDepth,
    onClose: closeShadeResults
  }, resultsEl))) : mode === 'dupe' && !dataReady ? /*#__PURE__*/React.createElement(CatalogueLoading, null) : mode === 'dupe' ? /*#__PURE__*/React.createElement(DupeFinder, {
    key: dupeResetKey,
    product: dupeProduct,
    onSelect: (p, filters) => {
      nextFilters.current = p && filters || null;
      setDupeProduct(p);
    },
    onUsePhoto: () => {
      setMode('photo');
      setDupeProduct(null);
    },
    onUseWheel: () => switchMode('wheel', 'dupe_no_results'),
    wishlist: wishlist,
    toggleWishlist: toggleWishlist,
    onNearby: hex => exploreOnChart(hex, 'dupe_nearby')
  }) : /*#__PURE__*/React.createElement(ListPicker, {
    wishlist: wishlist,
    selectedKey: selectedColor?.sourceKey,
    onPick: p => {
      setSelectedColor(listSeed(p));
      window.gtag?.('event', 'select_color', {
        method: 'list',
        hex: p.hex,
        name: p.shade
      });
    }
  }), selectedColor && mode === 'wheel' && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 28,
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 16px 8px 10px',
      background: '#fff',
      borderRadius: 40,
      border: '1px solid var(--border)',
      boxShadow: '0 2px 8px var(--shadow)',
      animation: 'fadeUp 0.2s ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: '50%',
      background: selectedColor.hex,
      boxShadow: `0 2px 8px ${selectedColor.hex}60`
    }
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--espresso)',
      lineHeight: 1.2
    }
  }, selectedColor.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-muted)',
      letterSpacing: '0.06em'
    }
  }, /*#__PURE__*/React.createElement(NoTr, null, selectedColor.hex.toUpperCase()))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setSelectedColor(null),
    style: {
      marginLeft: 4,
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: 'var(--text-muted)',
      fontSize: 16,
      lineHeight: 1,
      padding: '2px 4px'
    }
  }, "\xD7")), selectedColor && mode === 'list' && (() => {
    const p = selectedColor.item;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        maxWidth: 440,
        marginTop: 22,
        borderLeft: '2px solid var(--blush-deep)',
        padding: '2px 0 2px 14px',
        animation: 'fadeUp 0.2s ease'
      }
    }, /*#__PURE__*/React.createElement("p", {
      style: {
        fontFamily: 'Hanken Grotesk',
        fontSize: 14,
        color: 'var(--espresso-mid)',
        lineHeight: 1.5
      }
    }, "Want it a little warmer or cooler? See the shades around it on the color chart."), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => exploreOnChart(p.hex),
      style: {
        marginTop: 4,
        padding: 0,
        fontFamily: 'Hanken Grotesk',
        fontSize: 14,
        color: 'var(--espresso)',
        background: 'transparent',
        border: 'none',
        textDecoration: 'underline',
        textUnderlineOffset: 3,
        cursor: 'pointer',
        textAlign: 'left'
      }
    }, "Explore shades near ", /*#__PURE__*/React.createElement(NoTr, null, favShade(p)), " \u2192"));
  })(), mode === 'wheel' && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 11,
      color: 'var(--text-muted)',
      letterSpacing: '0.05em',
      fontFamily: 'Hanken Grotesk',
      marginTop: 8,
      textAlign: 'center'
    }
  }, "Select a color to browse matching lipstick shades"), !selectedColor && mode !== 'dupe' && mode !== 'hex' && /*#__PURE__*/React.createElement("div", {
    className: "mobile-picker-tips",
    style: {
      justifyContent: 'center',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: 'Hanken Grotesk',
      fontSize: 13,
      color: 'var(--text-muted)',
      letterSpacing: '0.02em'
    }
  }, "Your matches will appear here"))), mode !== 'hex' && /*#__PURE__*/React.createElement("div", {
    className: "results-col",
    ref: resultsRef
  }, resultsEl))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: mode === (PAGE_MODE || 'landing') ? 'block' : 'none'
    },
    ref: el => {
      const copy = document.getElementById('page-copy');
      if (el && copy && copy.parentNode !== el) el.appendChild(copy);
    }
  }), mode !== 'landing' && /*#__PURE__*/React.createElement("footer", {
    className: "site-foot"
  }, /*#__PURE__*/React.createElement("div", {
    className: "site-foot-in"
  }, /*#__PURE__*/React.createElement("span", null, "Lipstick Color Finder"), /*#__PURE__*/React.createElement("a", {
    href: "/privacy/"
  }, "Privacy"), /*#__PURE__*/React.createElement("a", {
    href: "https://www.pinterest.com/lipstickbycolor/",
    target: "_blank",
    rel: "noopener noreferrer",
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target: 'pinterest',
      location: 'footer'
    })
  }, "Pinterest"), /*#__PURE__*/React.createElement("a", {
    href: "https://www.instagram.com/lipstick.color.finder/",
    target: "_blank",
    rel: "noopener noreferrer",
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target: 'instagram',
      location: 'footer'
    })
  }, "Instagram"), /*#__PURE__*/React.createElement("a", {
    href: "https://forms.gle/EeCaetrPGkz3TTxU8",
    target: "_blank",
    rel: "noopener noreferrer",
    onClick: () => window.gtag?.('event', 'nav_link_click', {
      target: 'feedback',
      location: 'footer'
    })
  }, "Feedback & requests"), /*#__PURE__*/React.createElement("a", {
    href: "/privacy/#contact",
    onClick: e => {
      e.currentTarget.href = 'mailto:hello' + '@' + 'lipstickcolorfinder.com';
      window.gtag?.('event', 'nav_link_click', {
        target: 'contact',
        location: 'footer'
      });
    }
  }, "Contact"))), showTweaks && /*#__PURE__*/React.createElement(TweaksPanel, {
    tweaks: tweaks,
    setTweak: setTweak,
    onClose: () => {
      setShowTweaks(false);
      window.parent.postMessage({
        type: '__edit_mode_dismissed'
      }, '*');
    }
  }), /*#__PURE__*/React.createElement(ComparisonTray, {
    pinnedItems: pinnedItems,
    onRemove: p => togglePin(p),
    onClear: () => setPinnedItems([])
  }), sharedListKeys && /*#__PURE__*/React.createElement(SharedListPanel, {
    items: sharedList?.items,
    missing: sharedList?.missing || 0,
    loading: !sharedList,
    wishlist: wishlist,
    toggleWishlist: toggleWishlist,
    onSaveAll: saveSharedList,
    onClose: () => setSharedListKeys(null)
  }), showWishlist && /*#__PURE__*/React.createElement(WishlistPanel, {
    wishlist: wishlist,
    glowKey: firstHeartKey,
    onClose: () => {
      setShowWishlist(false);
      setFirstHeartKey(null);
    },
    onRemove: p => toggleWishlist(p),
    onClear: () => setWishlist([]),
    onFindSimilar: () => {
      setShowWishlist(false);
      setFirstHeartKey(null);
      switchMode('list', 'favorites_panel');
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  }), /*#__PURE__*/React.createElement("style", null, `
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(6px); }
          to   { opacity:1; transform:translateY(0); }
        }
        :root { --blush: ${tweaks.accentColor}; }
        tbody tr { transition: background 0.12s; }
        input[type=range] { width:100%; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:var(--border); border-radius:4px; }
      `));
}
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
