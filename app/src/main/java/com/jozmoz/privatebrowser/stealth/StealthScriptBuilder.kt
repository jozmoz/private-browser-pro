package com.jozmoz.privatebrowser.stealth

import com.jozmoz.privatebrowser.data.Profile
import org.json.JSONArray
import org.json.JSONObject

/**
 * Generates the per-profile anti-detect JavaScript injection payload for Android WebView.
 *
 * Security & Trusted Types invariants:
 * - Zero Blob URLs or Worker wrappers (100% compatible with `require-trusted-types-for 'script'`).
 * - Idempotent across repeated `onPageStarted` / `addDocumentStartJavaScript` evaluations.
 */
object StealthScriptBuilder {

    fun build(profile: Profile, realChromeMajor: String = "136"): String {
        val safeMajor = realChromeMajor.filter { it.isDigit() }.ifBlank { "136" }
        val osLower = profile.os.lowercase()
        val platform = when (osLower) {
            "mac" -> "MacIntel"
            "linux" -> "Linux x86_64"
            "android" -> "Linux armv8l"
            else -> "Win32"
        }

        val ua = if (profile.userAgent.isNotBlank()) {
            profile.userAgent
        } else {
            when (osLower) {
                "mac" -> "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$safeMajor.0.0.0 Safari/537.36"
                "linux" -> "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$safeMajor.0.0.0 Safari/537.36"
                "android" -> "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$safeMajor.0.0.0 Mobile Safari/537.36"
                else -> "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$safeMajor.0.0.0 Safari/537.36"
            }
        }

        val resParts = profile.resolution.split("x", "X")
        val screenWidth = (resParts.getOrNull(0)?.trim()?.toIntOrNull() ?: 1920).coerceIn(320, 7680)
        val screenHeight = (resParts.getOrNull(1)?.trim()?.toIntOrNull() ?: 1080).coerceIn(320, 4320)

        val primaryLang = profile.language.trim().ifBlank { "en-US" }
        val languagesJson = JSONArray().apply {
            put(primaryLang)
            val baseLang = primaryLang.split("-", "_")[0]
            if (baseLang.isNotBlank() && baseLang != primaryLang) {
                put(baseLang)
            }
            if (baseLang != "en") {
                put("en-US")
                put("en")
            }
        }

        val isCrossOs = osLower != "android"
        val isMobile = osLower == "android"
        val osPlatformName = when (osLower) {
            "mac" -> "macOS"
            "linux" -> "Linux"
            "android" -> "Android"
            else -> "Windows"
        }

        val config = JSONObject().apply {
            put("chromeMajor", safeMajor)
            put("hardwareConcurrency", profile.hardwareConcurrency.coerceIn(1, 128))
            put("deviceMemory", profile.deviceMemory.coerceIn(1, 128))
            put("platform", platform)
            put("osPlatform", osPlatformName)
            put("isCrossOs", isCrossOs)
            put("isMobile", isMobile)
            put("userAgent", ua)
            put("languages", languagesJson)
            put("screenWidth", screenWidth)
            put("screenHeight", screenHeight)
            put("canvasNoise", profile.canvasNoise)
            put("audioNoise", profile.audioNoise)
            put("webglNoise", profile.webglNoise)
            put("captchaSafe", profile.captchaSafe)
            put("webglVendor", profile.webglVendor)
            put("webglRenderer", profile.webglRenderer)
            put("webrtcProtection", profile.webrtcProtection)
            put("timezone", profile.timezone.trim())
        }

        val configLiteral = config.toString()
            .replace("</", "<\\/")
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")

        return """
            (function() {
                'use strict';
                const STEALTH_FLAG = Symbol.for('jozmoz.stealth.applied');
                if (window[STEALTH_FLAG]) return;
                try {
                    Object.defineProperty(window, STEALTH_FLAG, {
                        value: true,
                        writable: false,
                        enumerable: false,
                        configurable: false
                    });
                } catch (_) {
                    return;
                }

                const cfg = $configLiteral;
                const sharedHookedFns = new WeakMap();

                function makeGetter(propName, fn) {
                    const getter = Object.getOwnPropertyDescriptor({
                        get [propName]() {
                            return fn.call(this);
                        }
                    }, propName).get;
                    sharedHookedFns.set(getter, 'get ' + propName);
                    return getter;
                }

                function makeMethod(methodName, length, fn) {
                    const method = ({
                        [methodName](...args) {
                            return fn.apply(this, args);
                        }
                    })[methodName];
                    try {
                        Object.defineProperty(method, 'length', {
                            value: length,
                            writable: false,
                            enumerable: false,
                            configurable: true
                        });
                    } catch (_) {}
                    sharedHookedFns.set(method, methodName);
                    return method;
                }

                function defineProtoGetter(proto, prop, computeVal) {
                    if (!proto) return;
                    const origDesc = Object.getOwnPropertyDescriptor(proto, prop);
                    if (!origDesc || typeof origDesc.get !== 'function') return;
                    const origGet = origDesc.get;
                    Object.defineProperty(proto, prop, {
                        get: makeGetter(prop, function() {
                            const realVal = origGet.call(this);
                            return computeVal.call(this, realVal);
                        }),
                        configurable: true,
                        enumerable: origDesc.enumerable !== false
                    });
                }

                // 1. Native Function.prototype.toString Masking
                try {
                    const nativeToString = Function.prototype.toString;
                    Function.prototype.toString = makeMethod('toString', 0, function() {
                        if (sharedHookedFns.has(this)) {
                            return 'function ' + sharedHookedFns.get(this) + '() { [native code] }';
                        }
                        return nativeToString.call(this);
                    });
                } catch (_) {}

                // 2. Navigator Prototype Overrides
                try {
                    const navProto = Navigator.prototype;
                    const frozenLangs = Object.freeze((cfg.languages && cfg.languages.length ? cfg.languages : ['en-US', 'en']).slice());
                    defineProtoGetter(navProto, 'hardwareConcurrency', () => cfg.hardwareConcurrency);
                    defineProtoGetter(navProto, 'deviceMemory', () => cfg.deviceMemory);
                    defineProtoGetter(navProto, 'language', () => frozenLangs[0]);
                    defineProtoGetter(navProto, 'languages', () => frozenLangs);
                    defineProtoGetter(navProto, 'webdriver', () => false);
                    if (cfg.isCrossOs) {
                        defineProtoGetter(navProto, 'platform', () => cfg.platform);
                        defineProtoGetter(navProto, 'userAgent', () => cfg.userAgent);
                        defineProtoGetter(navProto, 'appVersion', () => cfg.userAgent.replace(/^Mozilla\//, ''));
                    }
                } catch (_) {}

                // 3. Client Hints (NavigatorUAData prototype only)
                try {
                    if (typeof NavigatorUAData !== 'undefined' && NavigatorUAData.prototype && cfg.isCrossOs) {
                        const UADProto = NavigatorUAData.prototype;
                        defineProtoGetter(UADProto, 'platform', () => cfg.osPlatform);
                        defineProtoGetter(UADProto, 'mobile', () => cfg.isMobile);
                        const origGetHighEntropy = UADProto.getHighEntropyValues;
                        if (typeof origGetHighEntropy === 'function') {
                            UADProto.getHighEntropyValues = makeMethod('getHighEntropyValues', 1, function(hints) {
                                return origGetHighEntropy.call(this, hints).then((data) => {
                                    if (!data || typeof data !== 'object') return data;
                                    const out = Object.assign({}, data);
                                    if ('platform' in out) out.platform = cfg.osPlatform;
                                    if ('mobile' in out) out.mobile = cfg.isMobile;
                                    if ('architecture' in out) out.architecture = cfg.isMobile ? 'arm' : 'x86';
                                    if ('bitness' in out) out.bitness = '64';
                                    if ('model' in out && !cfg.isMobile) out.model = '';
                                    return out;
                                });
                            });
                        }
                    }
                } catch (_) {}

                // 4. Screen Resolution (Prototype only when changed)
                try {
                    if (typeof Screen !== 'undefined' && Screen.prototype && window.screen &&
                        (window.screen.width !== cfg.screenWidth || window.screen.height !== cfg.screenHeight)) {
                        const scr = Screen.prototype;
                        defineProtoGetter(scr, 'width', () => cfg.screenWidth);
                        defineProtoGetter(scr, 'height', () => cfg.screenHeight);
                        defineProtoGetter(scr, 'availWidth', () => cfg.screenWidth);
                        defineProtoGetter(scr, 'availHeight', () => Math.max(320, cfg.screenHeight - 40));
                    }
                } catch (_) {}

                // 5. WebGL Vendor & Renderer Spoofing (+ optional WebGL buffer tweak when captchaSafe is off)
                try {
                    function hookWebGL(proto) {
                        if (!proto || typeof proto.getParameter !== 'function') return;
                        const origGetParameter = proto.getParameter;
                        proto.getParameter = makeMethod('getParameter', 1, function(param) {
                            const real = origGetParameter.call(this, param);
                            if (real !== null && real !== undefined) {
                                if (param === 0x9245 && cfg.webglVendor) return cfg.webglVendor;
                                if (param === 0x9246 && cfg.webglRenderer) return cfg.webglRenderer;
                            }
                            return real;
                        });
                        if (!cfg.captchaSafe && cfg.webglNoise && typeof proto.readPixels === 'function') {
                            const origReadPixels = proto.readPixels;
                            proto.readPixels = makeMethod('readPixels', 7, function(...args) {
                                const res = origReadPixels.apply(this, args);
                                try {
                                    const pixels = args[6];
                                    if (pixels && pixels.length >= 4 && typeof pixels[0] === 'number') {
                                        pixels[0] = (pixels[0] ^ 1) & 0xFF;
                                    }
                                } catch (_) {}
                                return res;
                            });
                        }
                    }
                    if (typeof WebGLRenderingContext !== 'undefined') hookWebGL(WebGLRenderingContext.prototype);
                    if (typeof WebGL2RenderingContext !== 'undefined') hookWebGL(WebGL2RenderingContext.prototype);
                } catch (_) {}

                // 6. Canvas & Audio Noise (ONLY when captchaSafe is false)
                if (!cfg.captchaSafe) {
                    if (cfg.canvasNoise && typeof HTMLCanvasElement !== 'undefined') {
                        try {
                            const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
                            HTMLCanvasElement.prototype.toDataURL = makeMethod('toDataURL', 0, function(...args) {
                                try {
                                    if (this.width > 16 && this.height > 16) {
                                        const copy = document.createElement('canvas');
                                        copy.width = this.width;
                                        copy.height = this.height;
                                        const cctx = copy.getContext('2d');
                                        if (cctx) {
                                            cctx.drawImage(this, 0, 0);
                                            const imgData = cctx.getImageData(0, 0, 1, 1);
                                            if (imgData.data[3] > 0) imgData.data[0] = (imgData.data[0] + 2) % 256;
                                            cctx.putImageData(imgData, 0, 0);
                                            return origToDataURL.apply(copy, args);
                                        }
                                    }
                                } catch (_) {}
                                return origToDataURL.apply(this, args);
                            });
                        } catch (_) {}
                    }

                    if (cfg.audioNoise && typeof AudioBuffer !== 'undefined') {
                        try {
                            const origGetChannelData = AudioBuffer.prototype.getChannelData;
                            AudioBuffer.prototype.getChannelData = makeMethod('getChannelData', 1, function(ch) {
                                const buffer = origGetChannelData.call(this, ch);
                                if (buffer && buffer.length > 0) {
                                    buffer[0] += 1e-7;
                                }
                                return buffer;
                            });
                        } catch (_) {}
                    }
                }

                // 7. WebRTC Local/Host IP Leak Protection (zero Blob/Worker)
                if (cfg.webrtcProtection) {
                    try {
                        const privateIpRe = /^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:|::1$)/i;
                        function isLeakyCandidateStr(candStr) {
                            if (!candStr || typeof candStr !== 'string') return false;
                            if (candStr.indexOf(' typ host') !== -1) return true;
                            if (candStr.indexOf('.local') !== -1) return true;
                            const parts = candStr.split(/\s+/);
                            if (parts.length > 4 && privateIpRe.test(parts[4])) return true;
                            return false;
                        }
                        function scrubSdp(sdp) {
                            if (!sdp || typeof sdp !== 'string') return sdp;
                            return sdp.split('\r\n').filter(line => {
                                if (line.indexOf('a=candidate:') === 0) {
                                    return !isLeakyCandidateStr(line);
                                }
                                return true;
                            }).join('\r\n');
                        }
                        function wrapPeerCtor(CtorName) {
                            const OrigPC = window[CtorName];
                            if (typeof OrigPC !== 'function') return;
                            const WrappedPC = function(config, constraints) {
                                const nextCfg = config ? Object.assign({}, config) : {};
                                if (nextCfg.iceServers && Array.isArray(nextCfg.iceServers) && nextCfg.iceServers.length > 0) {
                                    nextCfg.iceTransportPolicy = 'relay';
                                }
                                const pc = new OrigPC(nextCfg, constraints);
                                const origAddEvent = pc.addEventListener.bind(pc);
                                pc.addEventListener = function(type, listener, options) {
                                    if (type === 'icecandidate' && typeof listener === 'function') {
                                        const filteredListener = function(ev) {
                                            if (ev && ev.candidate && isLeakyCandidateStr(ev.candidate.candidate)) {
                                                return;
                                            }
                                            return listener.call(this, ev);
                                        };
                                        return origAddEvent(type, filteredListener, options);
                                    }
                                    return origAddEvent(type, listener, options);
                                };
                                let userOnIce = null;
                                Object.defineProperty(pc, 'onicecandidate', {
                                    get: () => userOnIce,
                                    set: (fn) => {
                                        userOnIce = fn;
                                        pc.addEventListener('icecandidate', function(ev) {
                                            if (typeof userOnIce === 'function') userOnIce.call(pc, ev);
                                        });
                                    },
                                    configurable: true
                                });
                                const descProps = ['localDescription', 'currentLocalDescription', 'pendingLocalDescription'];
                                for (let idx = 0; idx < descProps.length; idx++) {
                                    const propName = descProps[idx];
                                    const origDesc = Object.getOwnPropertyDescriptor(OrigPC.prototype, propName);
                                    if (origDesc && typeof origDesc.get === 'function') {
                                        Object.defineProperty(pc, propName, {
                                            get: () => {
                                                const d = origDesc.get.call(pc);
                                                if (!d || !d.sdp) return d;
                                                return { type: d.type, sdp: scrubSdp(d.sdp) };
                                            },
                                            configurable: true
                                        });
                                    }
                                }
                                return pc;
                            };
                            WrappedPC.prototype = OrigPC.prototype;
                            try {
                                Object.defineProperty(WrappedPC, 'length', {
                                    value: 0,
                                    writable: false,
                                    enumerable: false,
                                    configurable: true
                                });
                            } catch (_) {}
                            sharedHookedFns.set(WrappedPC, CtorName);
                            window[CtorName] = WrappedPC;
                        }
                        wrapPeerCtor('RTCPeerConnection');
                        wrapPeerCtor('webkitRTCPeerConnection');
                    } catch (_) {}
                }

                // 8. NaN-Proof, DST-Aware Timezone & Date Spoofing
                if (cfg.timezone && cfg.timezone !== 'system') {
                    try {
                        const targetTz = cfg.timezone;
                        const OrigDate = Date;
                        const OrigDTF = Intl.DateTimeFormat;
                        const actualTz = new OrigDTF().resolvedOptions().timeZone;
                        if (actualTz !== targetTz) {
                            const tzPartsFmt = new OrigDTF('en-US', {
                                timeZone: targetTz,
                                hourCycle: 'h23',
                                year: 'numeric', month: '2-digit', day: '2-digit',
                                hour: '2-digit', minute: '2-digit', second: '2-digit'
                            });
                            const tzLongNameFmt = new OrigDTF('en-US', {
                                timeZone: targetTz,
                                timeZoneName: 'long'
                            });
                            const origGetTime = OrigDate.prototype.getTime;
                            const origSetTime = OrigDate.prototype.setTime;
                            const origToLocaleString = OrigDate.prototype.toLocaleString;
                            const origToLocaleDateString = OrigDate.prototype.toLocaleDateString;
                            const origToLocaleTimeString = OrigDate.prototype.toLocaleTimeString;
                            const origResolvedOptions = OrigDTF.prototype.resolvedOptions;
                            const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                            const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

                            function pad2(n) { return n < 10 ? '0' + n : '' + n; }

                            function getTargetOffset(utcMs) {
                                if (Number.isNaN(utcMs)) return NaN;
                                try {
                                    const parts = tzPartsFmt.formatToParts(utcMs);
                                    let y = 0, m = 0, d = 0, h = 0, min = 0, s = 0;
                                    for (let i = 0; i < parts.length; i++) {
                                        const p = parts[i];
                                        if (p.type === 'year') y = parseInt(p.value, 10);
                                        else if (p.type === 'month') m = parseInt(p.value, 10);
                                        else if (p.type === 'day') d = parseInt(p.value, 10);
                                        else if (p.type === 'hour') h = parseInt(p.value, 10) % 24;
                                        else if (p.type === 'minute') min = parseInt(p.value, 10);
                                        else if (p.type === 'second') s = parseInt(p.value, 10);
                                    }
                                    const wallAsUtc = OrigDate.UTC(y, m - 1, d, h, min, s);
                                    const utcSecMs = Math.floor(utcMs / 1000) * 1000;
                                    return Math.round((utcSecMs - wallAsUtc) / 60000);
                                } catch (_) {
                                    return 0;
                                }
                            }

                            function getShiftedInfo(dateObj) {
                                const ms = origGetTime.call(dateObj);
                                if (Number.isNaN(ms)) return { valid: false, shifted: null, offsetMin: NaN };
                                const offsetMin = getTargetOffset(ms);
                                return { valid: true, ms, shifted: new OrigDate(ms - offsetMin * 60000), offsetMin };
                            }

                            function formatGmtPart(offsetMin) {
                                const sign = offsetMin <= 0 ? '+' : '-';
                                const absMin = Math.abs(offsetMin);
                                return 'GMT' + sign + pad2(Math.floor(absMin / 60)) + pad2(absMin % 60);
                            }

                            function getTzLongName(ms) {
                                try {
                                    const parts = tzLongNameFmt.formatToParts(ms);
                                    for (let i = 0; i < parts.length; i++) {
                                        if (parts[i].type === 'timeZoneName') return parts[i].value;
                                    }
                                } catch (_) {}
                                return targetTz;
                            }

                            function applyWallSetter(dateObj, utcSetterName, args) {
                                const info = getShiftedInfo(dateObj);
                                if (!info.valid) return origSetTime.call(dateObj, NaN);
                                const sh = info.shifted;
                                sh[utcSetterName](...args);
                                const newWallMs = sh.getTime();
                                if (Number.isNaN(newWallMs)) return origSetTime.call(dateObj, NaN);
                                const guessUtc = newWallMs + info.offsetMin * 60000;
                                const refinedOff = getTargetOffset(guessUtc);
                                return origSetTime.call(dateObj, newWallMs + refinedOff * 60000);
                            }

                            OrigDate.prototype.getTimezoneOffset = makeMethod('getTimezoneOffset', 0, function() {
                                return getShiftedInfo(this).offsetMin;
                            });
                            OrigDate.prototype.getHours = makeMethod('getHours', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCHours() : NaN; });
                            OrigDate.prototype.getMinutes = makeMethod('getMinutes', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCMinutes() : NaN; });
                            OrigDate.prototype.getSeconds = makeMethod('getSeconds', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCSeconds() : NaN; });
                            OrigDate.prototype.getDate = makeMethod('getDate', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCDate() : NaN; });
                            OrigDate.prototype.getDay = makeMethod('getDay', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCDay() : NaN; });
                            OrigDate.prototype.getMonth = makeMethod('getMonth', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCMonth() : NaN; });
                            OrigDate.prototype.getFullYear = makeMethod('getFullYear', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCFullYear() : NaN; });
                            OrigDate.prototype.getYear = makeMethod('getYear', 0, function() { const i = getShiftedInfo(this); return i.valid ? i.shifted.getUTCFullYear() - 1900 : NaN; });

                            OrigDate.prototype.setHours = makeMethod('setHours', 4, function(...args) { return applyWallSetter(this, 'setUTCHours', args); });
                            OrigDate.prototype.setMinutes = makeMethod('setMinutes', 3, function(...args) { return applyWallSetter(this, 'setUTCMinutes', args); });
                            OrigDate.prototype.setSeconds = makeMethod('setSeconds', 2, function(...args) { return applyWallSetter(this, 'setUTCSeconds', args); });
                            OrigDate.prototype.setMilliseconds = makeMethod('setMilliseconds', 1, function(...args) { return applyWallSetter(this, 'setUTCMilliseconds', args); });
                            OrigDate.prototype.setDate = makeMethod('setDate', 1, function(...args) { return applyWallSetter(this, 'setUTCDate', args); });
                            OrigDate.prototype.setMonth = makeMethod('setMonth', 2, function(...args) { return applyWallSetter(this, 'setUTCMonth', args); });
                            OrigDate.prototype.setFullYear = makeMethod('setFullYear', 3, function(...args) { return applyWallSetter(this, 'setUTCFullYear', args); });

                            OrigDate.prototype.toDateString = makeMethod('toDateString', 0, function() {
                                const info = getShiftedInfo(this);
                                if (!info.valid) return 'Invalid Date';
                                const sh = info.shifted;
                                return DAYS[sh.getUTCDay()] + ' ' + MONTHS[sh.getUTCMonth()] + ' ' + pad2(sh.getUTCDate()) + ' ' + sh.getUTCFullYear();
                            });
                            OrigDate.prototype.toTimeString = makeMethod('toTimeString', 0, function() {
                                const info = getShiftedInfo(this);
                                if (!info.valid) return 'Invalid Date';
                                const sh = info.shifted;
                                return pad2(sh.getUTCHours()) + ':' + pad2(sh.getUTCMinutes()) + ':' + pad2(sh.getUTCSeconds()) + ' ' +
                                    formatGmtPart(info.offsetMin) + ' (' + getTzLongName(info.ms) + ')';
                            });
                            OrigDate.prototype.toString = makeMethod('toString', 0, function() {
                                const info = getShiftedInfo(this);
                                if (!info.valid) return 'Invalid Date';
                                return this.toDateString() + ' ' + this.toTimeString();
                            });

                            OrigDate.prototype.toLocaleString = makeMethod('toLocaleString', 0, function(locales, options) {
                                origGetTime.call(this);
                                const opt = Object.assign({}, options);
                                if (!opt.timeZone) opt.timeZone = targetTz;
                                return origToLocaleString.call(this, locales, opt);
                            });
                            OrigDate.prototype.toLocaleDateString = makeMethod('toLocaleDateString', 0, function(locales, options) {
                                origGetTime.call(this);
                                const opt = Object.assign({}, options);
                                if (!opt.timeZone) opt.timeZone = targetTz;
                                return origToLocaleDateString.call(this, locales, opt);
                            });
                            OrigDate.prototype.toLocaleTimeString = makeMethod('toLocaleTimeString', 0, function(locales, options) {
                                origGetTime.call(this);
                                const opt = Object.assign({}, options);
                                if (!opt.timeZone) opt.timeZone = targetTz;
                                return origToLocaleTimeString.call(this, locales, opt);
                            });

                            OrigDTF.prototype.resolvedOptions = makeMethod('resolvedOptions', 0, function() {
                                const res = origResolvedOptions.call(this);
                                if (!res.timeZone || res.timeZone === actualTz) res.timeZone = targetTz;
                                return res;
                            });

                            const FakeDateTimeFormat = function DateTimeFormat(locales, options) {
                                const opt = Object.assign({}, options);
                                if (!opt.timeZone) opt.timeZone = targetTz;
                                if (new.target) return new OrigDTF(locales, opt);
                                return OrigDTF(locales, opt);
                            };
                            FakeDateTimeFormat.prototype = OrigDTF.prototype;
                            FakeDateTimeFormat.supportedLocalesOf = OrigDTF.supportedLocalesOf;
                            try {
                                Object.defineProperty(FakeDateTimeFormat, 'length', {
                                    value: 0,
                                    writable: false,
                                    enumerable: false,
                                    configurable: true
                                });
                            } catch (_) {}
                            sharedHookedFns.set(FakeDateTimeFormat, 'DateTimeFormat');
                            Intl.DateTimeFormat = FakeDateTimeFormat;
                        }
                    } catch (_) {}
                }
            })();
        """.trimIndent()
    }
}
