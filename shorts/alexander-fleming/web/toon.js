export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
const SH_SKIN = [
    0.96,
    0.86,
    0.84
];
const SH_CLOTH = [
    0.64,
    0.66,
    0.74
];
const SH_FELT = [
    0.62,
    0.62,
    0.7
];
const rad = (d)=>d * Math.PI / 180;
const clamp = (x, a, b)=>Math.max(a, Math.min(b, x));
export const mul = (c, m)=>{
    const n = parseInt(c.slice(1), 16);
    const ch = (v, k)=>Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
    return `#${ch(n >> 16 & 255, m[0])}${ch(n >> 8 & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c, k)=>mul(c, [
        k,
        k,
        k
    ]);
export const mix = (a, b, t)=>{
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const ch = (s)=>Math.round((A >> s & 255) * (1 - t) + (B >> s & 255) * t).toString(16).padStart(2, "0");
    return `#${ch(16)}${ch(8)}${ch(0)}`;
};
const rnd = (seed, k)=>{
    const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
};
const rotPts = (pts, a, cx, cy)=>pts.map(([x, y])=>[
            cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
            cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)
        ]);
const rotAbout = (q, a, c)=>rotPts([
        q
    ], a, c[0], c[1])[0];
const lerp2 = (a, b, t)=>[
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t
    ];
const curve = (a, k, b, n = 10)=>{
    const c = [
        2 * k[0] - (a[0] + b[0]) / 2,
        2 * k[1] - (a[1] + b[1]) / 2
    ], out = [];
    for(let i = 0; i <= n; i++){
        const t = i / n, s = 1 - t;
        out.push([
            s * s * a[0] + 2 * s * t * c[0] + t * t * b[0],
            s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]
        ]);
    }
    return out;
};
export const RIFLEMAN = {
    jacket: "#357650",
    pants: "#3d4440",
    boots: INK,
    hat: "shako",
    belt: "#f1efe6",
    buttons: "#d9dde0",
    rifle: true
};
export const OFFICER = {
    ...RIFLEMAN,
    hat: "shako_tall",
    buttons: "#e8c45a",
    sash: "#c0353a",
    sword: true,
    moustache: "#4a3020",
    rifle: false,
    belt: null,
    build: "stout"
};
export const KID = {
    jacket: "#f08a2c",
    pants: "#3b5b9a",
    boots: "#f4f1ea",
    hat: "cap",
    cap: "#e2453c",
    build: "kid"
};
export const PARENT = {
    jacket: "#7b5ac9",
    pants: "#3b3f52",
    boots: "#5a3b2a",
    hat: "hair",
    hair: "#5a3b2a"
};
export const SKINS = [
    SKIN,
    "#f5c9a0",
    "#ecd0b6",
    "#c99067"
];
export const soldier = (v = 0, extra = {})=>{
    const o = {
        ...RIFLEMAN,
        skin: SKINS[v % 4]
    };
    if (v % 4 === 1) o.moustache = "#4a3426";
    if (v % 4 === 3) o.moustache = "#2a201a";
    return {
        ...o,
        ...extra
    };
};
export const townsfolk = (v = 0)=>{
    const coats = [
        "#3f6fb5",
        "#8c3b4a",
        "#5d7a3a",
        "#b5653f",
        "#2f5f6a",
        "#7b5ac9"
    ];
    const o = {
        jacket: coats[v % 6],
        pants: "#3b3f52",
        boots: "#4a3426",
        skin: SKINS[v % 4]
    };
    return v % 2 ? {
        ...o,
        hat: "bonnet",
        dress: [
            "#d9a441",
            "#c25a7a",
            "#5a8fc2"
        ][v % 3]
    } : {
        ...o,
        hat: "tophat"
    };
};
export class Pen {
    g;
    ol = 12;
    rot = null;
    constructor(g){
        this.g = g;
    }
    P(x, y) {
        if (!this.rot) return [
            x,
            y
        ];
        const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
        return [
            cx + (x - cx) * c - (y - cy) * s + dx,
            cy + (x - cx) * s + (y - cy) * c + dy
        ];
    }
    path(pts, close) {
        const g = this.g;
        g.beginPath();
        pts.forEach((p, i)=>{
            const [x, y] = this.P(p[0], p[1]);
            if (i) g.lineTo(x, y);
            else g.moveTo(x, y);
        });
        if (close) g.closePath();
    }
    poly(pts, fill, ol) {
        const g = this.g, w = ol ?? this.ol;
        this.path(pts, true);
        if (fill) {
            g.fillStyle = fill;
            g.fill();
        }
        if (w) {
            g.lineWidth = w;
            g.strokeStyle = INK;
            g.lineJoin = "round";
            g.stroke();
        }
    }
    ell(cx, cy, rx, ry, fill, ol, a0 = 0, a1 = 360, rot = 0) {
        this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
    }
    line(pts, fill, w, ink = true) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        if (ink) {
            this.path(pts, false);
            g.strokeStyle = INK;
            g.lineWidth = w + 2 * this.ol * 0.9;
            g.stroke();
        }
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    stroke(pts, w, fill = INK) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    arc(cx, cy, rx, ry, a0, a1, w, fill = INK) {
        const pts = [];
        for(let i = 0; i <= 24; i++)pts.push([
            cx + rx * Math.cos(rad(a0 + (a1 - a0) * i / 24)),
            cy + ry * Math.sin(rad(a0 + (a1 - a0) * i / 24))
        ]);
        this.stroke(pts, w, fill);
    }
    dot(cx, cy, r, fill = INK) {
        const [x, y] = this.P(cx, cy);
        this.g.beginPath();
        this.g.arc(x, y, r, 0, Math.PI * 2);
        this.g.fillStyle = fill;
        this.g.fill();
    }
    clip(pts, fn) {
        const g = this.g;
        g.save();
        this.path(pts, true);
        g.clip();
        fn();
        g.restore();
    }
    shadedFill(pts, base, shadow, light, R, shift = 0.45, r0 = 1.05, r1 = 1.25) {
        const g = this.g, n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
        const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
        gr.addColorStop(0, base);
        gr.addColorStop(r0 / r1, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    gradFill(pts, base, shadow, light, flat = 0.22) {
        const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
        let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
            const d = x * dx + y * dy;
            lo = Math.min(lo, d);
            hi = Math.max(hi, d);
        }
        const dc = cx * dx + cy * dy;
        const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
        const gr = g.createLinearGradient(ax, ay, bx, by);
        gr.addColorStop(0, base);
        gr.addColorStop(flat, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    inkRing(pts, w0, thick, k = 0.45, col = INK) {
        const n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const out = [], inn = [];
        pts.forEach((q, i)=>{
            const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
            let nx = b[1] - a[1], ny = a[0] - b[0];
            const l = Math.hypot(nx, ny) || 1;
            nx /= l;
            ny /= l;
            const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
            out.push([
                q[0] + nx * h,
                q[1] + ny * h
            ]);
            inn.push([
                q[0] - nx * h,
                q[1] - ny * h
            ]);
        });
        const g = this.g;
        const trace = (r)=>{
            r.forEach(([x0, y0], i)=>{
                const [x, y] = this.P(x0, y0);
                if (i) g.lineTo(x, y);
                else g.moveTo(x, y);
            });
            g.closePath();
        };
        g.beginPath();
        trace(out);
        trace(inn.reverse());
        g.fillStyle = col;
        g.fill("evenodd");
    }
    band(pts, fill, w, rim, cap = "butt") {
        const g = this.g;
        g.lineCap = cap;
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = INK;
        g.lineWidth = w + 2 * rim;
        g.stroke();
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
        g.lineCap = "round";
    }
}
const ellPts = (cx, cy, rx, ry, a0 = 0, a1 = 360, rot = 0, n = 48)=>{
    const r = rad(rot), pts = [];
    for(let i = 0; i <= n; i++){
        const a = rad(a0 + (a1 - a0) * i / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
        pts.push([
            cx + x * Math.cos(r) - y * Math.sin(r),
            cy + x * Math.sin(r) + y * Math.cos(r)
        ]);
    }
    return pts;
};
const rrect = (x0, y0, x1, y1, r, n = 8)=>{
    const pts = [];
    for (const [cx, cy, a] of [
        [
            x1 - r,
            y0 + r,
            -90
        ],
        [
            x1 - r,
            y1 - r,
            0
        ],
        [
            x0 + r,
            y1 - r,
            90
        ],
        [
            x0 + r,
            y0 + r,
            180
        ]
    ])for(let i = 0; i <= n; i++)pts.push([
        cx + r * Math.cos(rad(a + 90 * i / n)),
        cy + r * Math.sin(rad(a + 90 * i / n))
    ]);
    return pts;
};
const taper = (p, a, b, wa, wb, col = INK)=>{
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    p.poly([
        [
            a[0] + nx * wa / 2,
            a[1] + ny * wa / 2
        ],
        [
            b[0] + nx * wb / 2,
            b[1] + ny * wb / 2
        ],
        [
            b[0] - nx * wb / 2,
            b[1] - ny * wb / 2
        ],
        [
            a[0] - nx * wa / 2,
            a[1] - ny * wa / 2
        ]
    ], col, 0);
    p.dot(a[0], a[1], wa / 2, col);
    p.dot(b[0], b[1], wb / 2, col);
};
export const blobPts = (cx, cy, B, n = 72)=>{
    const ph = [
        rnd(B.seed, 11),
        rnd(B.seed, 12),
        rnd(B.seed, 13)
    ].map((v)=>v * Math.PI * 2);
    const pts = [];
    for(let i = 0; i < n; i++){
        const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
        let X = Math.sign(c) * Math.abs(c) ** e;
        const Y = Math.sign(s) * Math.abs(s) ** e;
        X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
        const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
        const x = B.a * X * r, y = B.b * Y * r;
        pts.push([
            cx + x * Math.cos(B.rot) - y * Math.sin(B.rot),
            cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)
        ]);
    }
    return pts;
};
export const headBlob = (seed, a = 118, facing = 0)=>({
        a,
        b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
        nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5),
        nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
        egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
        asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
        rot: rad(8 * (rnd(seed, 7) - 0.5)),
        noise: 0.008,
        seed
    });
export const thickAngle = (light)=>Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);
const FACE = {
    neutral: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "dash"
    },
    stern: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            3,
            -2
        ],
        mouth: "frown"
    },
    grin: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -3,
            -3
        ],
        mouth: "grin"
    },
    laugh: {
        eye: [
            "squeeze",
            "squeeze"
        ],
        brow: [
            -4,
            -4
        ],
        mouth: "laugh"
    },
    whistle: {
        eye: [
            "dash",
            "dash"
        ],
        brow: [
            -2,
            -4
        ],
        mouth: "o"
    },
    nervous: {
        eye: [
            "small",
            "small"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    shock: {
        eye: [
            "shock",
            "shock"
        ],
        brow: [
            -7,
            -6
        ],
        mouth: "O"
    },
    relief: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "smileWide"
    },
    relief_open: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "grin"
    },
    dazed: {
        eye: [
            "spiral",
            "spiral"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    pained: {
        eye: [
            "squeeze",
            "lid"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "teeth"
    },
    smile: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smirk"
    },
    smile_closed: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smile"
    },
    lick: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "lick"
    }
};
const halfLid = (k)=>k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k;
const eyeKind = (k, lid)=>lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b)=>b === true ? 1 : Number(b) || 0;
const eye = (p, kind, x, ey, u, side, look, skin)=>{
    const lx = x + look * 3 * u, lw = 3.8 * u;
    switch(kind){
        case "dot":
            p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0);
            break;
        case "small":
            p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0);
            break;
        case "lid":
            p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey - u
                ],
                [
                    x + 9 * u,
                    ey - u
                ]
            ], lw);
            break;
        case "slit":
            p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey
                ],
                [
                    x + 9 * u,
                    ey
                ]
            ], lw);
            break;
        case "happy":
            p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw);
            break;
        case "dash":
            p.stroke([
                [
                    x - 8.5 * u,
                    ey
                ],
                [
                    x + 8.5 * u,
                    ey
                ]
            ], lw);
            break;
        case "squeeze":
            p.stroke([
                [
                    x + 6 * u * side,
                    ey - 5 * u
                ],
                [
                    x - 6 * u * side,
                    ey
                ],
                [
                    x + 6 * u * side,
                    ey + 5 * u
                ]
            ], lw);
            break;
        case "shock":
        case "shockHalf":
            p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u);
            p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
            if (kind === "shockHalf") {
                p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360);
                p.stroke([
                    [
                        x - 11 * u,
                        ey
                    ],
                    [
                        x + 11 * u,
                        ey
                    ]
                ], 2.6 * u);
            }
            break;
        default:
            {
                const s = [];
                for(let t = 1; t < 15; t++)s.push([
                    x + Math.cos(t * 0.9) * t * 0.55 * u,
                    ey + Math.sin(t * 0.9) * t * 0.55 * u
                ]);
                p.stroke(s, 2.4 * u);
            }
    }
};
const dmouth = (p, mx, y, rx, ry, u, tongue = false)=>{
    p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
    p.clip([
        [
            mx - rx,
            y
        ],
        [
            mx + rx,
            y
        ],
        [
            mx + rx,
            y + 3 * u
        ],
        [
            mx - rx,
            y + 3 * u
        ]
    ], ()=>p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
    if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
    p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};
const mouth = (p, kind, mx, my, u, k = 1)=>{
    const mw = 4 * u;
    switch(kind){
        case "dash":
            p.stroke([
                [
                    mx - 5.5 * u * k,
                    my
                ],
                [
                    mx + 5.5 * u * k,
                    my - 0.8 * u
                ]
            ], mw);
            break;
        case "frown":
            p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw);
            break;
        case "smirk":
            p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw);
            break;
        case "smile":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            break;
        case "smileWide":
            p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw);
            break;
        case "grin":
            dmouth(p, mx, my - u, 12 * u * k, 8 * u, u);
            break;
        case "laugh":
            dmouth(p, mx, my, 16 * u * k, 11 * u, u, true);
            break;
        case "o":
            p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u);
            break;
        case "O":
            p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u);
            break;
        case "wave":
            {
                const s = [];
                for(let i = 0; i <= 12; i++)s.push([
                    mx - 9 * u * k + i * 1.5 * u * k,
                    my + 1.5 * u * Math.sin(i * 1.3)
                ]);
                p.stroke(s, 3 * u);
                break;
            }
        case "teeth":
            p.poly([
                [
                    mx - 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 11 * u * k,
                    my + 4 * u
                ],
                [
                    mx - 11 * u * k,
                    my + 4 * u
                ]
            ], WHITE, 3 * u);
            for (const j of [
                -1,
                0,
                1
            ])p.stroke([
                [
                    mx + j * 6 * u * k,
                    my - 4 * u
                ],
                [
                    mx + j * 6 * u * k,
                    my + 4 * u
                ]
            ], 1.5 * u);
            break;
        case "lick":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u);
            break;
    }
};
const faceFront = (p, cx, cy, W, expr, facing, look, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
    const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
    for (const side of [
        -1,
        1
    ]){
        const x = fx + side * ex;
        const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
        eye(p, kind, x, ey, u, side, look, skin);
        const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
        if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
        else taper(p, [
            x - side * 8.5 * u,
            by + dI * u
        ], [
            x + side * 8.5 * u,
            by + dO * u
        ], 5 * u, 2.5 * u);
    }
    const mx = cx + 8 * u * facing, my = cy + 20 * u;
    mouth(p, F.mouth, mx, my, u);
    if (moustache) for (const s of [
        -1,
        1
    ])taper(p, [
        mx + s * 1.5 * u,
        cy + 12.5 * u
    ], [
        mx + s * (stout ? 19 : 15) * u,
        cy + (stout ? 10.5 : 15) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const faceSide = (p, hx, hy, W, expr, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
    const kind = eyeKind(F.eye[1], lid);
    eye(p, kind, ex, ey, u, 1, 0.6, skin);
    const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
    if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [
        ex + 8 * u,
        by + dI * u
    ], [
        ex - 7 * u,
        by - u + dO * u
    ], 5 * u, 2.5 * u);
    p.stroke([
        [
            hx + 44 * u,
            hy + 4 * u
        ],
        [
            hx + 47.5 * u,
            hy + 9 * u
        ],
        [
            hx + 43 * u,
            hy + 10 * u
        ]
    ], 3 * u);
    mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
    if (moustache) taper(p, [
        hx + 41 * u,
        hy + 13.5 * u
    ], [
        hx + 25 * u,
        hy + (stout ? 11.5 : 16) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
const hatBehind = (p, o, H, cx, hc, light, thick, ow, side)=>{
    if (o.hat !== "bonnet") return;
    const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, {
        ...H,
        a: H.a * 1.17,
        b: H.b * 1.13,
        asym: 0,
        egg: 0.04,
        seed: H.seed + 3
    });
    p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
    p.inkRing(bb, ow * 0.85, thick);
};
const hatOn = (p, o, hp, H, cx, hc, light, seed, facing, side)=>{
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
    const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5));
    const R = (pts)=>rotPts(pts, a, cx, hc);
    const sag = (yb, wb)=>{
        const base = [];
        for(let i = 0; i <= 12; i++){
            const t = i / 12;
            base.push([
                cx + wb * (2 * t - 1),
                yb + 3 * u * (1 - (2 * t - 1) ** 2)
            ]);
        }
        return base;
    };
    if (o.hat === "shako" || o.hat === "shako_tall") {
        const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
        if (tall) p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 5 * u,
                    yb - ht + 0.07 * HH
                ],
                [
                    cx + wt + 5 * u,
                    yb - ht + 0.07 * HH
                ]
            ]), "#e8c45a", 0.06 * HH, 1.5 * u));
        p.poly(body, null, ow);
        const deg = a * 180 / Math.PI;
        if (side) {
            p.poly(R([
                [
                    cx + 36 * u,
                    yb - 1 * u
                ],
                [
                    cx + 60 * u,
                    yb + 8 * u
                ],
                [
                    cx + 34 * u,
                    yb + 6 * u
                ]
            ]), "#16171b", 2.5 * u);
            const [tx, ty] = R([
                [
                    cx + 24 * u,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        } else {
            const [px, py] = R([
                [
                    cx + 3 * u * facing,
                    yb + 3 * u
                ]
            ])[0];
            p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg);
            const [bx, by] = R([
                [
                    cx,
                    yb - 0.45 * ht
                ]
            ])[0];
            p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg);
            p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
            const [tx, ty] = R([
                [
                    cx,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        }
    } else if (o.hat === "cap" || o.hat === "hair") {
        const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
        const keep = (x, y)=>y < cut || side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b;
        const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i)=>keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
        const arc = [
            ...hp.slice(startIdx),
            ...hp.slice(0, startIdx)
        ].filter(([x, y])=>keep(x, y)).map(([x, y])=>[
                cx + (x - cx) * 1.03,
                hc + (y - hc) * 1.03
            ]);
        if (arc.length < 3) return;
        if (o.hat === "hair") {
            const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
            for(let i = 1; i < 6; i++)arc.push([
                x0 + (x1 - x0) * i / 6,
                y0 + (y1 - y0) * i / 6 + (i % 2 ? 4 * u : 0)
            ]);
        }
        const col = o.hat === "cap" ? o.cap : o.hair;
        p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
        p.poly(arc, null, ow);
        if (o.hat === "hair") {
            const s = side ? -1 : facing || 1;
            p.stroke([
                [
                    cx + s * 10 * u,
                    cut - 30 * u
                ],
                [
                    cx + s * 2 * u,
                    cut - 12 * u
                ]
            ], 1.2 * u);
        }
        if (o.hat === "cap") {
            const deg = a * 180 / Math.PI;
            if (side) p.poly(R([
                [
                    cx + 40 * u,
                    cut - 2 * u
                ],
                [
                    cx + 74 * u,
                    cut + 4 * u
                ],
                [
                    cx + 40 * u,
                    cut + 6 * u
                ]
            ]), shade(col, 0.8), ow);
            else {
                const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([
                    [
                        cx + s * 4 * u,
                        cut + 1.5 * u
                    ]
                ])[0];
                p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
            }
        }
    } else if (o.hat === "tophat") {
        const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
        p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 4 * u,
                    yb - 0.13 * HH
                ],
                [
                    cx + wt + 4 * u,
                    yb - 0.13 * HH
                ]
            ]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
        p.poly(body, null, ow);
        const [bx, by] = R([
            [
                cx,
                yb + 1 * u
            ]
        ])[0];
        p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, a * 180 / Math.PI);
    } else if (o.hat === "bonnet") {
        const [bx, by] = R([
            [
                cx + (side ? 6 * u : 0),
                crown + 0.16 * HH
            ]
        ])[0];
        p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
        p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
        const cy = hc + H.b * 0.98;
        p.stroke([
            [
                cx - 14 * u,
                cy - 4 * u
            ],
            [
                cx,
                cy + 2 * u
            ],
            [
                cx + 14 * u,
                cy - 4 * u
            ]
        ], 2 * u, BONNET_BRIM);
    }
};
const BUILD = {
    adult: {
        a: 118,
        torso: 1.1,
        legs: 1.4,
        tw: 0.8
    },
    stout: {
        a: 118,
        torso: 1.15,
        legs: 1.32,
        tw: 0.92
    },
    kid: {
        a: 112,
        torso: 0.85,
        legs: 1.0,
        tw: 0.72
    }
};
const footStroke = (p, a, b, w, col)=>{
    if (col !== INK) p.stroke([
        a,
        b
    ], w + 3, INK);
    p.stroke([
        a,
        b
    ], w, col);
};
export const bodyFront = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave, light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
    const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
    const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
    const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
    const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
    const thick = thickAngle(light), ow = 5 * u;
    const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
    const legW = 5.8 * u, footW = 7.5 * u;
    p.rot = null;
    if (mode === "sit") {
        for (const side of [
            -1,
            1
        ]){
            const h = [
                300 + side * 15 * u,
                hipY
            ], k = [
                300 + side * 36 * u,
                hipY + 0.2 * HH
            ], f = [
                300 + side * 44 * u,
                sole - 8 * u
            ];
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, [
                f[0] - side * 2 * u,
                f[1]
            ], [
                f[0] + side * 12 * u,
                f[1] - 5 * u
            ], footW, footCol);
        }
    } else if (mode === "fall") {
        const legs = [
            [
                [
                    300 - 15 * u,
                    hipY
                ],
                [
                    300 - 46 * u,
                    hipY + 0.5 * HH
                ],
                [
                    300 - 70 * u,
                    hipY + 0.72 * HH
                ]
            ],
            [
                [
                    300 + 15 * u,
                    hipY
                ],
                [
                    300 + 50 * u,
                    hipY + 0.45 * HH
                ],
                [
                    300 + 76 * u,
                    hipY + 0.22 * HH
                ]
            ]
        ];
        legs.forEach(([h, k, f], i)=>{
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, f, [
                f[0] + (i ? 14 : -14) * u,
                f[1] + (i ? -6 : 4) * u
            ], footW, footCol);
        });
    } else if (o.dress) {
        for (const side of [
            -1,
            1
        ]){
            const fx = 300 + side * 12 * u, fy = sole - 4 * u;
            p.stroke([
                [
                    fx,
                    sole - 0.4 * HH
                ],
                [
                    fx + side * u,
                    fy
                ]
            ], legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 12 * u,
                fy + u
            ], footW, footCol);
        }
    } else {
        const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
        for (const [side, ph] of [
            [
                -1,
                0
            ],
            [
                1,
                0.5
            ]
        ]){
            const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
            const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
            const k = [
                (hx + fx) / 2 + side * (1.5 * u + up * 0.16),
                (hipY + fy) / 2 - up * 0.08
            ];
            p.stroke(curve([
                hx,
                hipY
            ], k, [
                fx,
                fy
            ]), legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 13 * u,
                fy + 0.5 * u
            ], footW, footCol);
        }
    }
    const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
    const A = tilt + sway;
    p.rot = A ? [
        rad(A),
        300,
        hipY
    ] : null;
    const dress = !!o.dress && mode !== "sit" && mode !== "fall";
    const T = {
        a: Bd.tw / 2 * W / 1.06,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.6,
        egg: o.build === "stout" ? 0.17 : 0.12,
        asym: 0.04 * facing,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const sh = (side)=>[
            tcx + side * 0.85 * T.a,
            chin + 0.12 * HH
        ];
    const hang = (side, fwd)=>{
        const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
        const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
        return [
            S,
            [
                ex,
                S[1] + 0.48 * HH
            ],
            [
                hx,
                chin + 1.04 * HH - Math.abs(fwd) * 9 * u
            ]
        ];
    };
    const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
    const R0 = [
        300 + 47 * u,
        torsoBot + 0.12 * HH
    ], R1 = [
        300 + 64 * u,
        crown - 0.32 * HH
    ];
    const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
    const arms = [];
    if (mode === "sit") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.1 * T.a + 6 * u),
                sh(side)[1] + 0.4 * HH
            ],
            [
                tcx + side * (1.2 * T.a + 10 * u),
                torsoBot + 0.04 * HH
            ]
        ],
        front: false
    });
    else if (mode === "fall") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.15 * T.a + 12 * u),
                sh(side)[1] - 0.25 * HH
            ],
            [
                tcx + side * (1.3 * T.a + 24 * u),
                sh(side)[1] - 0.68 * HH
            ]
        ],
        front: false
    });
    else {
        arms.push({
            pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw),
            front: false
        });
        if (rifle) {
            const G = lerp2(R0, R1, 0.1);
            arms.push({
                pts: [
                    sh(1),
                    [
                        tcx + 1.12 * T.a + 5 * u,
                        sh(1)[1] + 0.45 * HH
                    ],
                    G
                ],
                front: false
            });
        } else if (wave !== undefined) {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.1 * T.a + 10 * u + 3 * u * wave,
                        S[1] - 0.22 * HH
                    ],
                    [
                        tcx + 1.18 * T.a + 16 * u + 12 * u * wave,
                        S[1] - 0.6 * HH
                    ]
                ],
                front: false
            });
        } else if (prop === "icecream") {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.05 * T.a + 4 * u,
                        S[1] + 0.45 * HH
                    ],
                    [
                        tcx + 0.5 * T.a,
                        S[1] + 0.4 * HH
                    ]
                ],
                front: true
            });
        } else if (Array.isArray(prop)) {
            const S = sh(1), k = clamp(prop[1], 0, 1);
            const E = lerp2([
                tcx + 1.1 * T.a + 10 * u,
                S[1] - 0.15 * HH
            ], [
                tcx + 1.2 * T.a + 10 * u,
                S[1] + 0.3 * HH
            ], k);
            const Hd = lerp2([
                tcx + 1.15 * T.a + 14 * u,
                S[1] - 0.55 * HH
            ], [
                tcx + 1.45 * T.a + 22 * u,
                S[1] + 0.35 * HH
            ], k);
            arms.push({
                pts: [
                    S,
                    E,
                    Hd
                ],
                front: true
            });
        } else arms.push({
            pts: hang(1, sw),
            front: false
        });
    }
    const drawArm = (a)=>{
        p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
        p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u);
    };
    if (rifle) {
        p.band([
            R0,
            R1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(R0, R1, 0.6),
            R1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    if (o.sword && mode !== "sit") {
        const s0 = [
            tcx - 0.75 * T.a,
            torsoBot - 0.2 * HH
        ];
        p.band([
            s0,
            [
                s0[0] - Math.sin(rad(25)) * 0.8 * HH,
                s0[1] + Math.cos(rad(25)) * 0.8 * HH
            ]
        ], "#c9ccd2", 3 * u, 1.2 * u, "round");
    }
    for (const a of arms)if (!a.front) drawArm(a);
    if (dress) {
        const D = {
            a: 0.5 * W * 0.98,
            b: 0.5 * (sole - 0.35 * HH - (chin - 0.2 * HH)),
            nTop: 2.0,
            nBot: 3.0,
            egg: 0.35,
            asym: 0.03 * facing,
            rot: 0,
            noise: 0.006,
            seed: seed + 9
        };
        const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
        p.gradFill(dp, o.dress, mul(o.dress, SH_CLOTH), light);
        p.inkRing(dp, ow, thick);
        const Sw = {
            a: 0.37 * W,
            b: 0.3 * HH,
            nTop: 2.2,
            nBot: 2.4,
            egg: 0.1,
            asym: 0,
            rot: 0,
            noise: 0.006,
            seed: seed + 8
        };
        const sp = blobPts(300, chin + 0.12 * HH, Sw);
        p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.inkRing(sp, ow * 0.9, thick);
    } else {
        p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.clip(tp, ()=>{
            if (o.belt) {
                for (const s of [
                    -1,
                    1
                ])p.band([
                    [
                        tcx - s * 0.75 * T.a,
                        chin - 0.05 * HH
                    ],
                    [
                        tcx + s * 0.8 * T.a,
                        torsoBot - 0.1 * HH
                    ]
                ], o.belt, 5.5 * u, 1.8 * u);
                const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
                p.poly([
                    [
                        xc - 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc + 3.5 * u
                    ],
                    [
                        xc - 3.5 * u,
                        yc + 3.5 * u
                    ]
                ], "#d9dde0", 1.5 * u);
            }
            if (o.sash) p.band([
                [
                    tcx - 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ],
                [
                    tcx + 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ]
            ], o.sash, 0.13 * HH, 1.8 * u);
            for(let i = 0; i < 4; i++){
                const y = chin + 0.12 * HH + i * 0.2 * HH;
                if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
                p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK);
                p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
            }
        });
        if (o.sash) {
            const s = facing || 1;
            p.poly([
                [
                    tcx + s * 0.55 * T.a,
                    torsoBot - 0.3 * HH
                ],
                [
                    tcx + s * 0.75 * T.a,
                    torsoBot + 0.05 * HH
                ],
                [
                    tcx + s * 0.45 * T.a,
                    torsoBot + 0.02 * HH
                ]
            ], o.sash, 1.6 * u);
        }
        p.inkRing(tp, ow, thick);
    }
    for (const a of arms)if (a.front) {
        drawArm(a);
        const [hx, hy] = a.pts[2];
        if (prop === "icecream") {
            p.poly([
                [
                    hx - 8 * u,
                    hy - 12 * u
                ],
                [
                    hx + 8 * u,
                    hy - 12 * u
                ],
                [
                    hx,
                    hy + 7 * u
                ]
            ], "#e0a35a", 1.8 * u);
            p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        } else if (Array.isArray(prop)) {
            const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
            const Rh = (pts)=>rotPts(pts, ang, hx, hy);
            p.band(Rh([
                [
                    hx,
                    hy + 12 * u
                ],
                [
                    hx,
                    hy - 44 * u
                ]
            ]), "#8a5a34", 5 * u, 1.5 * u, "round");
            p.poly(Rh([
                [
                    hx - 12 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 42 * u
                ],
                [
                    hx - 12 * u,
                    hy - 42 * u
                ]
            ]), "#7d848c", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        }
    }
    if (prop === "shako") {
        const [hx, hy] = arms[0].pts[2];
        p.poly([
            [
                hx - 14 * u,
                hy + 3 * u
            ],
            [
                hx + 14 * u,
                hy + 3 * u
            ],
            [
                hx + 16 * u,
                hy + 30 * u
            ],
            [
                hx - 16 * u,
                hy + 30 * u
            ]
        ], "#3a3d47", 2.2 * u);
        p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
        p.dot(hx, hy, 5.5 * u);
    }
    const Ah = A + headTilt, [cpx, cpy] = rotAbout([
        300,
        chin
    ], rad(A), [
        300,
        hipY
    ]);
    p.rot = Ah ? [
        rad(Ah),
        300,
        chin,
        cpx - 300,
        cpy - chin
    ] : null;
    hatBehind(p, o, H, 300, hc, light, thick, ow, false);
    const hp = blobPts(300, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
const ik = (hip, ank, l1, l2)=>{
    const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
    const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
    return [
        hip[0] + l1 * Math.cos(k),
        hip[1] + l1 * Math.sin(k)
    ];
};
const SWING_HIP = 733;
export const bodySide = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = {
        ...headBlob(seed, Bd.a, 1),
        asym: 0.12,
        rot: rad(3 + 3 * (rnd(seed, 7) - 0.5))
    };
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
    const thick = thickAngle(light), ow = 5 * u;
    const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
    const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
    const legs = [];
    let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
    if (mode === "march") {
        const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
        const st = (ph)=>{
            const c = ((phase + ph) % 1 + 1) % 1;
            if (c < 0.5) {
                const s = c / 0.5;
                return {
                    x: S / 2 - S * s,
                    h: 0,
                    stance: true,
                    s
                };
            }
            const s = (c - 0.5) / 0.5;
            return {
                x: -S / 2 + S * s - S / Math.PI * Math.sin(2 * Math.PI * s),
                h: liftH * Math.sin(Math.PI * s),
                stance: false,
                s
            };
        };
        const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
        const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
        hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
        for (const [L, near] of [
            [
                fL,
                false
            ],
            [
                nL,
                true
            ]
        ])legs.push({
            ank: [
                300 + L.x,
                ankY - L.h
            ],
            pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)),
            near
        });
        lean = 4 + 3 * Math.cos(2 * two * phase);
        nearFwd = nL.x / (S / 2);
    } else if (mode === "push") {
        hipY = ankY - 0.87 * legLen;
        legs.push({
            ank: [
                300 - 0.5 * legLen,
                ankY
            ],
            pitch: rad(-8),
            near: false
        }, {
            ank: [
                300 + 0.32 * legLen,
                ankY
            ],
            pitch: 0,
            near: true
        });
        lean = 14 * pose;
    } else if (mode === "swing") {
        hipY = SWING_HIP;
        const a = rad(60 * pose);
        for (const [dx, near] of [
            [
                -6,
                false
            ],
            [
                0,
                true
            ]
        ]){
            const knee = [
                300 + l1 * 0.98 + dx * u,
                hipY + 6 * u
            ];
            legs.push({
                ank: [
                    knee[0] + l2 * Math.sin(a),
                    knee[1] + l2 * Math.cos(a)
                ],
                pitch: -a * 0.5,
                near
            });
        }
    } else {
        legs.push({
            ank: [
                300 - 4 * u,
                ankY
            ],
            pitch: 0,
            near: false
        }, {
            ank: [
                300 + 4 * u,
                ankY
            ],
            pitch: 0,
            near: true
        });
    }
    const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip = [
        300,
        hipY
    ];
    p.rot = null;
    for (const L of legs){
        const knee = mode === "swing" ? [
            300 + l1 * 0.98 + (L.near ? 0 : -6 * u),
            hipY + 6 * u
        ] : ik(hip, L.ank, l1, l2);
        const hp0 = [
            300 + (L.near ? 0 : -5 * u),
            hipY
        ];
        p.stroke([
            hp0,
            knee,
            L.ank
        ], 5.8 * u, L.near ? nearCol : farCol);
        const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
        footStroke(p, [
            L.ank[0] - 3 * u * c,
            L.ank[1] - 3 * u * s
        ], [
            L.ank[0] + 13 * u * c,
            L.ank[1] + 13 * u * s + 0.5 * u
        ], 7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
    }
    p.rot = lean ? [
        rad(lean),
        300,
        hipY
    ] : null;
    const T = {
        a: (o.build === "stout" ? 0.36 : 0.31) * W,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.5,
        egg: 0.1,
        asym: 0.06,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
    const S = [
        tcx + 0.05 * T.a,
        chin + 0.14 * HH
    ], aLen = 0.95 * HH;
    const swingArm = (ang)=>{
        const e = [
            S[0] + Math.sin(ang) * aLen * 0.5,
            S[1] + Math.cos(ang) * aLen * 0.5
        ], a2 = ang + rad(16) * Math.sign(ang || 1);
        return [
            S,
            e,
            [
                e[0] + Math.sin(a2) * aLen * 0.5,
                e[1] + Math.cos(a2) * aLen * 0.5
            ]
        ];
    };
    const rifle = !!o.rifle && (mode === "march" || mode === "stand");
    const B0 = [
        tcx + 0.72 * T.a,
        chin + 0.58 * HH
    ], B1 = [
        tcx - 0.95 * T.a - 22 * u,
        crown - 0.4 * HH
    ];
    let near, far;
    if (mode === "swing") {
        near = [
            S,
            [
                S[0] + 12 * u,
                S[1] - 0.16 * HH
            ],
            [
                300 + 6 * u,
                chin - 0.3 * HH
            ]
        ];
        far = [
            S,
            [
                S[0] + 8 * u,
                S[1] - 0.18 * HH
            ],
            [
                300 + 2 * u,
                chin - 0.36 * HH
            ]
        ];
    } else if (mode === "push") {
        const reach = 0.55 * HH + 0.45 * HH * pose;
        let hN = [
            S[0] + reach,
            S[1] + 0.06 * HH
        ];
        if (opts.hand) {
            const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
            const tg = [
                300 + dx * Math.cos(th) - dy * Math.sin(th),
                hipY + dx * Math.sin(th) + dy * Math.cos(th)
            ];
            hN = [
                hN[0] + (tg[0] - hN[0]) * pose,
                hN[1] + (tg[1] - hN[1]) * pose
            ];
        }
        near = [
            S,
            [
                (S[0] + hN[0]) / 2,
                (S[1] + hN[1]) / 2 + 0.06 * HH
            ],
            hN
        ];
        far = [
            S,
            [
                (S[0] + hN[0]) / 2 - 4 * u,
                (S[1] + hN[1]) / 2 - 0.02 * HH
            ],
            [
                hN[0] - 6 * u,
                hN[1] - 0.08 * HH
            ]
        ];
    } else if (rifle) {
        near = [
            S,
            [
                S[0] - 4 * u,
                S[1] + 0.42 * HH
            ],
            B0
        ];
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0);
    } else {
        near = swingArm(rad(-30) * nearFwd);
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
    }
    if (far) {
        p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm);
        p.dot(far[2][0], far[2][1], 5.5 * u);
    }
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, ()=>{
        if (o.belt) p.band([
            [
                tcx - 0.65 * T.a,
                chin - 0.05 * HH
            ],
            [
                tcx + 0.75 * T.a,
                torsoBot - 0.1 * HH
            ]
        ], o.belt, 5.5 * u, 1.8 * u);
        if (o.sash) p.band([
            [
                tcx - 1.3 * T.a,
                torsoBot - 0.32 * HH
            ],
            [
                tcx + 1.3 * T.a,
                torsoBot - 0.32 * HH
            ]
        ], o.sash, 0.13 * HH, 1.8 * u);
        if (!o.dress) for(let i = 0; i < 3; i++){
            const y = chin + 0.16 * HH + i * 0.24 * HH;
            p.dot(tcx + 0.8 * T.a, y, 3 * u, INK);
            p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
        }
    });
    p.inkRing(tp, ow, thick);
    if (rifle) {
        p.band([
            B0,
            B1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(B0, B1, 0.6),
            B1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol);
    p.dot(near[2][0], near[2][1], 5.5 * u);
    const hx = 300 + 4 * u;
    hatBehind(p, o, H, hx, hc, light, thick, ow, true);
    const hp = blobPts(hx, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
export const swingKid = (p, o, kick, expr, light = DEF_LIGHT, blink = 0)=>{
    const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
    const seat = rope + 18, x0 = 150, x1 = 550;
    p.line([
        [
            350,
            20
        ],
        [
            x0 + 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
    p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
    const g = p.g;
    g.save();
    g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
    g.scale(k, k);
    bodySide(new Pen(g), o, {
        expr,
        mode: "swing",
        pose: kick,
        light,
        seed: 5,
        blink
    });
    g.restore();
    p.line([
        [
            350,
            20
        ],
        [
            x1 - 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
};
export const fxNote = (p, kind, col = "#1f2a44")=>{
    p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
    p.stroke([
        [
            110,
            190
        ],
        [
            110,
            40
        ]
    ], 14);
    if (kind === 0) p.poly([
        [
            110,
            40
        ],
        [
            170,
            70
        ],
        [
            170,
            110
        ],
        [
            110,
            82
        ]
    ], col, 8);
    else {
        p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
        p.stroke([
            [
                186,
                160
            ],
            [
                186,
                20
            ]
        ], 14);
        p.poly([
            [
                110,
                40
            ],
            [
                186,
                20
            ],
            [
                186,
                50
            ],
            [
                110,
                70
            ]
        ], col, 8);
    }
};
export const fxBurst = (p, t, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230)=>{
    const c = 250, e = 1 - (1 - t) ** 3;
    for(let i = 0; i < rays; i++){
        const a = rad(i * 360 / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
        p.poly([
            [
                c + r0 * 0.5 * Math.cos(a + 0.18),
                c + r0 * 0.5 * Math.sin(a + 0.18)
            ],
            [
                c + ra * Math.cos(a),
                c + ra * Math.sin(a)
            ],
            [
                c + r0 * 0.5 * Math.cos(a - 0.18),
                c + r0 * 0.5 * Math.sin(a - 0.18)
            ]
        ], col, Math.max(3, 8 * (1 - t)));
    }
    if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};
export const fxSplash = (p, t)=>{
    const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
    const blue = "#bfe8ff", deep = "#6cc0f0";
    if (rise > 0.02) {
        const pts = [];
        for(let i = 0; i < 19; i++){
            const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
            pts.push([
                c - 330 + 660 * i / 18,
                size - 120 - h
            ]);
        }
        p.poly([
            ...pts,
            [
                c + 330,
                size - 90
            ],
            [
                c - 330,
                size - 90
            ]
        ], blue, 10);
        p.ell(c, size - 100, 360, 46, deep, 10);
    }
    for(let i = 0; i < 8; i++){
        const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
        if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
    }
};
export const fxPuff = (p, t)=>{
    for(let i = 0; i < 5; i++){
        const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
        p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
    }
};
export const fxStars = (p, t)=>{
    for(let i = 0; i < 4; i++){
        const a = t * Math.PI * 2 + i * Math.PI / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts = [];
        for(let k = 0; k < 10; k++){
            const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90);
            pts.push([
                x + r * Math.cos(b),
                y + r * Math.sin(b)
            ]);
        }
        p.poly(pts, "#ffd84a", 6);
    }
};
export const fxCreak = (p, t)=>{
    const j = 6 * Math.sin(t * 40);
    for (const a of [
        -30,
        0,
        30
    ]){
        const b = rad(a - 90);
        p.stroke([
            [
                150 + 70 * Math.cos(b) + j,
                230 + 70 * Math.sin(b)
            ],
            [
                150 + 100 * Math.cos(b) + 10 + j,
                230 + 100 * Math.sin(b)
            ],
            [
                150 + 130 * Math.cos(b) + j,
                230 + 130 * Math.sin(b)
            ]
        ], 10);
    }
};
export const fxRing = (p, t)=>{
    const g = p.g;
    for(let k = 0; k < 3; k++){
        const u = t - k * 0.22;
        if (u <= 0 || u >= 1) continue;
        g.beginPath();
        g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
        g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa";
        g.lineWidth = 9 * (1 - u) + 3;
        g.stroke();
    }
};
export const fxSign = (p)=>{
    const g = p.g, RED = "#d42f2f";
    p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
    p.poly(rrect(14, 14, 686, 506, 40), null, 14);
    p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
    g.beginPath();
    g.moveTo(112, 470);
    g.quadraticCurveTo(350, 300, 588, 470);
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.lineCap = "round";
    g.stroke();
    for (const x of [
        88,
        612
    ])p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
    for (const x of [
        150,
        278,
        406,
        534
    ]){
        p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);
        p.stroke([
            [
                x - 8,
                210
            ],
            [
                x + 34,
                262
            ],
            [
                x + 46,
                338
            ]
        ], 15, INK);
        p.stroke([
            [
                x + 6,
                210
            ],
            [
                x - 12,
                274
            ],
            [
                x - 36,
                336
            ]
        ], 15, INK);
        p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);
        p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
    }
    for (const [a, b] of [
        [
            [
                96,
                70
            ],
            [
                604,
                452
            ]
        ],
        [
            [
                604,
                70
            ],
            [
                96,
                452
            ]
        ]
    ]){
        p.stroke([
            a,
            b
        ], 58, "#ffffff");
        p.stroke([
            a,
            b
        ], 42, RED);
    }
};
export const fxCloud = (p, seed)=>{
    const blobs = [
        [
            150,
            190,
            80
        ],
        [
            250,
            150,
            105
        ],
        [
            360,
            160,
            95
        ],
        [
            450,
            195,
            70
        ],
        [
            300,
            210,
            90
        ]
    ];
    for (const [x, y, r] of blobs)p.ell(x + seed * 37 % 20 - 10, y, r, r * 0.8, "#ffffff", 0);
    p.ell(300, 235, 230, 40, "#ffffff", 0);
};
export const fxShadow = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 256);
    g.save();
    g.filter = "blur(9px)";
    const lg = g.createLinearGradient(0, 205, 0, 22);
    lg.addColorStop(0, mix(col, WHITE, 0.08));
    lg.addColorStop(0.55, mix(col, WHITE, 0.3));
    lg.addColorStop(1, mix(col, WHITE, 0.85));
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(40, 205);
    g.bezierCurveTo(36, 120, 46, 50, 64, 30);
    g.bezierCurveTo(82, 50, 92, 120, 88, 205);
    g.closePath();
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
};
export const fxContact = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.32,
            0.02
        ],
        [
            0.5,
            0.22
        ],
        [
            0.66,
            0.58
        ],
        [
            0.82,
            0.88
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};
export const fxPlank = (p)=>{
    p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
    p.line([
        [
            40,
            46
        ],
        [
            150,
            44
        ],
        [
            270,
            50
        ]
    ], "#7d5234", 4);
    p.line([
        [
            60,
            62
        ],
        [
            200,
            64
        ],
        [
            284,
            60
        ]
    ], "#7d5234", 4);
    p.dot(36, 54, 5, INK);
    p.dot(284, 54, 5, INK);
};
export const fxDrum = (p)=>{
    p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
    p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
    p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
    p.line([
        [
            52,
            88
        ],
        [
            82,
            172
        ],
        [
            112,
            88
        ],
        [
            142,
            172
        ],
        [
            172,
            88
        ],
        [
            202,
            172
        ]
    ], INK, 6);
    p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};
export const fxBlob = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.5,
            0.04
        ],
        [
            0.64,
            0.18
        ],
        [
            0.76,
            0.42
        ],
        [
            0.87,
            0.72
        ],
        [
            0.95,
            0.92
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};
FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
FACE.tired = { eye: ["lid", "lid"], brow: [1, 0], mouth: "dash" }; // bored, sleepless: heavy lids, flat mouth
FACE.sad = { eye: ["lid", "lid"], brow: [2, 3], mouth: "frown" }; // grief: heavy lids, raised inner brows, downturned mouth
// Tanganyika laughter epidemic — the laughter is STRAINED / involuntary, never joyful:
// squeezed-shut eyes + pained brows + wide-open mouth, with tear streaks (O.tears).
FACE.strain = { eye: ["squeeze", "squeeze"], brow: [-3, 2], mouth: "teeth" };
// FIX ROUND (Great Fire, 6 Dec 2026): strain was mouth "laugh" — the workmen
// (S6) and Pepys/Penn (S9) read as grinning. Gritted teeth keeps the squeezed
// eyes and reads as straining/grim, never joyful.
FACE.faint = { eye: ["dash", "dash"], brow: [0, -1], mouth: "dash" }; // passed out: closed eyes, slack mouth
// Percy Spencer — calm and unfazed, one eyebrow raised: he felt no heat. The FACE
// structure gives both brows the same offsets, so the quizzical raised-inner-brow read
// stands in for the single raised eyebrow at this scale.
FACE.calm = { eye: ["lid", "lid"], brow: [4, -2], mouth: "dash" };

// ---------------- Roman-era cast (our own designs), built on the Pen / blob / face helpers above ----------------
const STEEL = "#aeb6bf", BRASS = "#d9a845", LEATHER = "#7a4a2a";
export const OUTFITS = {
  legion: { tunic: "#b8322f", cape: "#8f2228", skin: SKIN, helmet: true, armor: true, spear: true, shield: true },
  old: { tunic: "#9c4a3c", cape: "#6e3330", skin: "#f3d6bb", helmet: "old", armor: true, spear: true, shield: false, beard: "#f4f1ea", brows: "#f4f1ea" },
  toga: { tunic: "#f1ead8", skin: "#f5c9a0", toga: "#6b3c8f", hair: "#3b2a20", stout: true },
  civA: { tunic: "#4f7fb8", skin: "#f5c9a0", hair: "#5a3b2a" },
  civB: { tunic: "#d9a441", skin: SKIN, hair: "#2b211c", dress: "#c25a7a" },
  civC: { tunic: "#5d8a3a", skin: "#c99067", hair: "#1e1714", stout: true },
  workA: { tunic: "#8a5d3b", skin: "#f5c9a0", cap: "#c2733a", apron: "#d8c9a6" },
  workB: { tunic: "#3f6a6f", skin: "#ecd0b6", cap: "#5b4a8a", moustache: "#4a3020" },
  // Year Without a Summer cast — distinct hair/outfit colours so the four at the window and table read apart
  byron: { tunic: "#2e2a4a", cape: "#5a1e28", skin: "#f5c9a0", hair: "#1a1210" },          // dark indigo + dark red cape, black hair
  percy: { tunic: "#3f6a6f", skin: "#f5c9a0", hair: "#c9a227" },                           // teal, blond hair
  mary: { tunic: "#7a4a8a", dress: "#7a4a8a", skin: "#f8dcc0", hair: "#6b3b1e" },           // purple dress, brown hair
  polidori: { tunic: "#6e6e60", skin: "#ecd0b6", hair: "#3b2a20", moustache: "#3b2a20" },   // grey, dark moustache
  farmer: { tunic: "#5d6e3a", skin: "#d9a06a", cap: "#d9b23a", apron: "#d8c9a6" },          // green, straw-yellow cap
  scientist: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#8a8a8a" },                       // pale coat, grey hair
  creature: { tunic: "#4a4a4a", skin: "#9ab88a", hair: "#1a1a1a", stout: true, bolts: true, flatTop: true }, // greenish skin, dark, Frankenstein neck bolts + flat-top head
  // London Beer Flood cast — 1814 working London: dark coats, aprons, bonnets, one powdered wig
  crick: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#3b2a20" },                       // storehouse clerk: dark brown coat, brown hair
  worker: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#d8c9a6" },      // brewery worker: brown coat, cap, apron
  coroner: { tunic: "#1e1e26", skin: "#f0d0b0", wig: true },                            // coroner: black coat, powdered wig
  mourner: { tunic: "#2a2226", dress: "#2a2226", skin: "#ecd0b6", hair: "#1a1210" },   // wake mourner: black dress, dark hair
  family: { tunic: "#5a4a3a", skin: "#f5c9a0", hair: "#4a3520" },                       // St Giles family member: muted brown coat
  eleanor: { tunic: "#5a4a3a", dress: "#6a5a48", skin: "#f5c9a0", hair: "#6b3b1e", apron: "#e8e0d0" }, // servant girl: brown dress, white apron
  juror: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#6a6a5a" },                        // inquest juror: dark grey coat, grey hair
  // The Woman Who Fell Seventy-Five Stories cast — 1945 New York
  betty: { tunic: "#2e3a5a", dress: "#2e3a5a", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#2e3a5a", soot: true }, // Betty Lou Oliver, 20: navy operator uniform + cap, soot-smudged face
  oscar: { tunic: "#1e2e4a", skin: "#e8c8a0", cap: "#f2f2ee" },                        // Oscar: Navy sailor, white cap
  rescuer: { tunic: "#5a4a3a", skin: "#f5c9a0", cap: "#6a5a44" },                     // first-aid worker / rescuer: work clothes + cap
  nurse: { tunic: "#f2f2ee", dress: "#f2f2ee", skin: "#f5c9a0", hair: "#3b2a20", cap: "#ffffff" }, // hospital nurse: white uniform + cap
  // Charles Joughin cast — 1912 Titanic. Bakers in white toques + aprons, carrying loaves.
  joughin: { tunic: "#2e3a4a", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", apron: "#f2f2ee", toque: true }, // chief baker: dark jacket, white apron, moustache, tall white toque
  baker: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#4a3520", apron: "#f2f2ee", toque: true, loaves: true }, // one of the thirteen bakers: white jacket + apron, toque, stack of four loaves
  passenger: { tunic: "#3a3a44", skin: "#f5c9a0", hair: "#2b211c" }, // 1912 gentleman: dark coat
  passengerF: { tunic: "#5a3a4a", dress: "#6a4a5a", skin: "#f8dcc0", hair: "#1a1210" }, // Edwardian lady: dark dress, dark hair
  child: { tunic: "#4a6a8a", skin: "#f8dcc0", hair: "#6b4a2a" }, // small boy in a blue coat
  officer: { tunic: "#1e2e4a", skin: "#f5c9a0", cap: "#1e2e4a" }, // ship's officer: navy uniform + peaked cap
  // SS Eastland cast — 1915 Chicago. Captain Harry Pedersen, 57: navy uniform,
  // peaked cap, grey hair, grey moustache (O.cap + O.moustache + O.hair).
  pedersen: { tunic: "#1e2e4a", skin: "#f5c9a0", cap: "#1e2e4a", hair: "#8a8a8a", moustache: "#8a8a8a" },
  // Emu War cast — 1932 Western Australia. Soldiers in khaki with slouch hats;
  // Meredith in an officer's peaked cap; farmers in slouch hats + work shirts.
  // NOTE: this `farmer` overrides the earlier YWS farmer above (same key, last wins).
  soldier: { tunic: "#8a7a4a", skin: "#e8c8a0", slouch: "#7a6a3e", moustache: "#4a3020" }, // Australian soldier 1932: khaki tunic, slouch hat, moustache
  meredith: { tunic: "#6a5a3a", skin: "#f5c9a0", peaked: "#4a3a28", moustache: "#3b2a20" }, // Major Meredith: darker khaki, officer's peaked cap, moustache
  farmer: { tunic: "#5d6e3a", skin: "#d9a06a", slouch: "#8a7a4a", apron: "#d8c9a6" }, // wheat farmer: green shirt, slouch hat, apron
  // Tanganyika laughter epidemic — 1962 mission school, Kashasha, Lake Victoria.
  // Schoolgirls in simple uniform dresses (varied colours/hair so the three at the
  // front read apart); the teacher in a dark jacket; Nshamba villagers in work
  // clothes. Skin tones are Tanzanian browns. O.tears draws tear streaks (strained,
  // involuntary laughter — never joy). O.bundle draws a cloth bundle at the belly
  // (girls walking home carry their things; use with arms in 'belly' pose).
  schoolgirl: { tunic: "#3a6a8a", dress: "#3a6a8a", skin: "#8a5a3a", hair: "#1a1210", tears: true }, // blue dress, dark hair
  schoolgirl0: { tunic: "#3a6a8a", dress: "#3a6a8a", skin: "#8a5a3a", hair: "#1a1210" }, // same, no tears (before the episode starts)
  schoolgirl20: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#a06a42", hair: "#241a12" }, // maroon, no tears
  schoolgirl30: { tunic: "#4a7a3a", dress: "#4a7a3a", skin: "#96603a", hair: "#1e1714" }, // green, no tears
  schoolgirl2: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#a06a42", hair: "#241a12", tears: true }, // maroon dress
  schoolgirl3: { tunic: "#4a7a3a", dress: "#4a7a3a", skin: "#96603a", hair: "#1e1714", tears: true }, // green dress
  teacher: { tunic: "#5a4a3a", skin: "#7a5238", hair: "#8a8a8a" }, // mission teacher: dark jacket, grey hair
  villager: { tunic: "#8a6a3a", skin: "#8a5a3a", hair: "#1a1210" }, // Nshamba villager: ochre shirt
  villagerF: { tunic: "#a06a3a", dress: "#a06a3a", skin: "#96603a", hair: "#241a12" }, // Nshamba woman: ochre dress
  // Percy Spencer and the microwave — 1945, Raytheon radar lab. Spencer: pale lab coat
  // over shirt and tie, grey hair, moustache, round spectacles. O.glasses draws the
  // spectacles (romanFront, after faceFront); O.tie draws the necktie; opts.goo draws
  // the melted candy bar + drips at his pocket; opts.bill draws the tiny $2 bill in his
  // right hand, held in front of his torso (the 'belly' pose — never on his head).
  // The colleague wears a dark shirt and tie; opts.yolk draws the exploded
  // egg splat across his face (eyes stay visible above the splat).
  spencer: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#8a8a8a", moustache: "#4a3020", glasses: true, tie: "#4a4a5a" }, // Percy Spencer, 51: lab coat, grey hair, moustache, spectacles
  colleague: { tunic: "#4a5a6a", skin: "#ecd0b6", hair: "#3b2a20", tie: "#7a2a2a" }, // Raytheon colleague: dark shirt, dark red tie
  // Dancing Plague of 1518 — medieval Strasbourg. Townsfolk in muted wools and
  // linen; the dancers wear FACE.strain (involuntary, exhausted — never joyful).
  // The lead dancer is 'dancer' (rose dress); the crowd reuses dancer/townF/townF2/
  // townM/townM2 in rotation so the ~30 figures in shot 4 read apart.
  dancer: { tunic: "#8a4a5a", dress: "#8a4a5a", skin: "#f5c9a0", hair: "#6b3b1e" }, // the first dancer: rose dress, brown hair
  townF: { tunic: "#5a6a8a", dress: "#5a6a8a", skin: "#ecd0b6", hair: "#3b2a20" }, // townswoman: blue dress, dark hair
  townF2: { tunic: "#5a7a4a", dress: "#5a7a4a", skin: "#f5c9a0", hair: "#1a1210" }, // townswoman: green dress, black hair
  townM: { tunic: "#6a5a3a", skin: "#f5c9a0", hair: "#4a3520", cap: "#7a6a4a" }, // townsman: brown tunic, cap
  townM2: { tunic: "#4a4a5a", skin: "#ecd0b6", hair: "#8a8a8a" }, // townsman: grey tunic, grey hair
  physician: { tunic: "#3a3a4a", dress: "#3a3a4a", skin: "#f5c9a0", hair: "#8a8a8a", beard: "#c9c9c9" }, // robed physician: dark robe, grey hair + beard
  patient: { tunic: "#e8e4d8", skin: "#e89070", hair: "#6b3b1e" }, // the flushed patient: fever-red skin, pale nightshirt
  council: { tunic: "#2a2a3a", skin: "#f5c9a0", hair: "#8a8a8a", beard: "#c9c9c9", cap: "#2a2a3a" }, // council member: dark robe, fur-trim cap, grey beard
  musician: { tunic: "#a85a2a", skin: "#f5c9a0", hair: "#3b2a20", cap: "#7a3a2a" }, // market musician: rust tunic, red cap
  musician2: { tunic: "#3a6a5a", skin: "#ecd0b6", hair: "#2b211c", cap: "#2a4a3a" }, // second musician: green tunic, dark cap
  priest: { tunic: "#2a2a30", dress: "#2a2a30", skin: "#f5c9a0", hair: "#c9c9c9", beard: "#e8e8e8" }, // priest at the St Vitus chapel: black robe, white beard
  // Mount Pelée / Ludger Sylbaris — 1902 Martinique. Sylbaris is a 27-year-old
  // Black Martinican sailor; the guard is a French colonial gendarme; the
  // townsfolk and rescuers are Saint-Pierre working people (varied brown skins,
  // pastel shirts/dresses, straw caps). The circus suit is plain dark, no cap.
  sylbaris: { tunic: "#3a5a7a", skin: "#7a4a30", cap: "#2a3a4a" }, // Ludger Sylbaris, 27: sailor's cap, blue work shirt, brown skin
  sylbarisSuit: { tunic: "#2a2a30", skin: "#7a4a30", hair: "#1a1210" }, // Sylbaris touring with Barnum & Bailey: plain dark suit, no cap
  guard: { tunic: "#2a2a34", skin: "#ecd0b6", cap: "#1e1e26", moustache: "#1a1210" }, // French colonial guard: dark uniform, peaked cap, moustache
  townM: { tunic: "#6a5a3a", skin: "#8a5a3a", hair: "#241a12", cap: "#c9b23a" }, // Saint-Pierre townsman: brown shirt, straw cap
  townF: { tunic: "#c96a5a", dress: "#c96a5a", skin: "#96603a", hair: "#1a1210" }, // townswoman: coral dress, dark hair
  townF2: { tunic: "#5a7a6a", dress: "#5a7a6a", skin: "#a06a42", hair: "#241a12" }, // townswoman: green dress
  townM2: { tunic: "#4a6a8a", skin: "#96603a", hair: "#1e1714" }, // townsman: blue shirt
  rescuer2: { tunic: "#7a6a4a", skin: "#8a5a3a", cap: "#5a4a3a" }, // second rescuer: khaki work clothes + cap
  rescuer3: { tunic: "#5a4a5a", skin: "#a06a42", cap: "#3a3a44" }, // third rescuer: grey work clothes + cap
  // Roy Sullivan — Shenandoah park ranger, 1942–1977. Green uniform shirt, campaign
  // hat (O.rangerHat: wide flat brim, tall crown), gold badge (O.badge). The same
  // outfit for every strike — the man does not change, the lightning does.
  // opts.scorch draws the strike-1 evidence (hole in the boot + burn strip up the
  // leg, shot 3); opts.hairFire / opts.smolder draw the burning / smoldering hair
  // above the crown (shots 5, 9, 11, 12); opts.branch draws a stout branch gripped
  // in the right hand (shot 12).
  roy: { tunic: "#5a6a3a", skin: "#f5c9a0", hair: "#3b2a20", rangerHat: "#6a5a3a", badge: true }, // Roy Sullivan: ranger green, campaign hat, gold badge
  // Ed Pulaski — Great Fire of 1910. "Big Ed": 6 ft 4 in ranger at Wallace,
  // Idaho. Ranger green shirt, campaign hat (O.rangerHat), dark hair +
  // moustache, gold badge. He is drawn TALL (s 1.3 in story.js) against the
  // crew. opts.revolver draws his revolver in the right hand (shots 1, 5);
  // opts.bandage draws the white head wrap (shot 7, aftermath, no wound).
  // Firefighters: 1910 period work clothes, caps; firemanSoot is the
  // soot-smudged tunnel variant (O.soot, as Betty's). fireman2/3 vary the
  // shirt/cap so the line of men reads apart.
  pulaski: { tunic: "#4a5a34", skin: "#f5c9a0", hair: "#2b211c", moustache: "#2b211c", rangerHat: "#5a4a32", badge: true },
  fireman: { tunic: "#4a3a2e", skin: "#e8c8a0", cap: "#3a2e24", apron: "#5a4a3a" },
  firemanSoot: { tunic: "#3a2e26", skin: "#d8b890", cap: "#2e2620", soot: true },
  fireman2: { tunic: "#5a4a38", skin: "#ecd0b6", cap: "#4a3a28" },
  fireman3: { tunic: "#3e3a34", skin: "#e8c8a0", hair: "#3b2a20", moustache: "#3b2a20" },
  // Vasa — Stockholm, 1628. 17th-century sailors: loose shirts, soft caps, beards;
  // Captain Söfring Hansson and Vice Admiral Klas Fleming in dark officer's coats
  // with peaked caps; the quay crowd in varied work clothes; museum visitors in
  // modern bright clothes (so the 1961/1990 scenes read as a different century).
  sailor: { tunic: "#4a5a6a", skin: "#f5c9a0", cap: "#3a4a5a", beard: "#4a3520" }, // sailor: blue-grey shirt, soft cap, brown beard
  sailor2: { tunic: "#6a5a44", skin: "#e8c8a0", hair: "#3b2a20" }, // sailor: brown shirt, dark hair
  sailor3: { tunic: "#7a6a4a", skin: "#ecd0b6", cap: "#5a4a3a", moustache: "#3b2a20" }, // sailor: tan shirt, cap, moustache
  sailorF: { tunic: "#8a5a4a", dress: "#8a5a4a", skin: "#f8dcc0", hair: "#1a1210" }, // quay woman: rust dress, dark hair
  captain: { tunic: "#1e2e4a", skin: "#f5c9a0", peaked: "#1e2e4a", moustache: "#3b2a20", beard: "#c9c9c9" }, // Captain Söfring Hansson: navy coat, peaked cap, grey beard
  admiral: { tunic: "#2a2a3a", skin: "#ecd0b6", peaked: "#2a2a3a", beard: "#e8e8e8" }, // Vice Admiral Klas Fleming: dark coat, peaked cap, white beard
  visitor: { tunic: "#c96a3a", skin: "#f5c9a0", hair: "#2b211c" }, // museum visitor: orange shirt, dark hair
  visitor2: { tunic: "#3a7a5a", skin: "#e8c8a0", hair: "#6b3b1e" }, // museum visitor: green shirt, brown hair
  visitorF: { tunic: "#5a6a8a", dress: "#5a6a8a", skin: "#f8dcc0", hair: "#1a1210" }, // museum visitor: blue dress, dark hair
  visitor3: { tunic: "#8a8a8a", skin: "#ecd0b6", hair: "#8a8a8a" }, // older museum visitor: grey shirt, grey hair
  // Juliane Koepcke — 1971 Peru / the Amazon. Juliane, 17: light-blue dress, dark
  // brown hair, ONE sandal (O.oneSandal — the right foot is bare; fact 3). The same
  // outfit for shots 2–11; the swollen eye is opts.swollenEye (shot 4+). Dr Juliane
  // Diller (shot 12): the same person grown up — khaki field shirt, greying hair,
  // round spectacles, notebook in hand (opts.notebook). The three lumbermen wear
  // work shirts + caps; the parents appear only inside the thought bubble (shot 6).
  juliane: { tunic: "#6a8ab0", dress: "#6a8ab0", skin: "#f5c9a0", hair: "#4a2e1e", oneSandal: true },
  diller: { tunic: "#7a6a44", skin: "#f5c9a0", hair: "#8a7a68", glasses: true },
  lumber1: { tunic: "#8a3a2a", skin: "#e8c8a0", cap: "#5a3a2a", beard: "#3a2a1e" },
  lumber2: { tunic: "#4a6a3a", skin: "#d9a06a", cap: "#6a5a44", moustache: "#2a1e14" },
  lumber3: { tunic: "#3a5a7a", skin: "#c99067", cap: "#c9b23a", beard: "#4a3520" },
  parentM: { tunic: "#4a5a6a", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20" },
  parentF: { tunic: "#7a4a6a", dress: "#7a4a6a", skin: "#f8dcc0", hair: "#2b211c" },
  // Hindenburg disaster — 1937 Lakehurst / Manhattan. Pruss: navy uniform,
  // peaked cap, moustache. Späh: the vaudeville acrobat, dark jacket. Morrison:
  // dark suit + tie, mouth wide open (FACE.shock). Nehlsen: the Presto engineer,
  // work shirt + cap. Ground crew in khaki work clothes + caps; Manhattan
  // onlookers in 1930s coats, dresses and hats. The lounge passenger reuses
  // the existing 'passengerF' outfit.
  pruss: { tunic: "#1e2e4a", skin: "#f5c9a0", peaked: "#1e2e4a", moustache: "#3b2a20", tie: "#c9a227" }, // Captain Max Pruss: navy coat, peaked cap, moustache, gold tie
  spah: { tunic: "#7a2a2a", skin: "#f5c9a0", hair: "#1a1210" }, // Joseph Späh, acrobat: dark red jacket, black hair
  morrison: { tunic: "#2a2a30", skin: "#f5c9a0", hair: "#3b2a20", tie: "#7a2a2a" }, // Herbert Morrison: dark suit, dark red tie
  nehlsen: { tunic: "#4a5a6a", skin: "#ecd0b6", cap: "#5a4a3a", moustache: "#2a1e14" }, // Charlie Nehlsen: work shirt, cap, moustache
  crew1: { tunic: "#6a5a3a", skin: "#e8c8a0", cap: "#4a3a28" }, // Lakehurst ground crew: khaki, dark cap
  crew2: { tunic: "#5a6a4a", skin: "#d9a06a", cap: "#3a3a44" }, // ground crew: green shirt, grey cap
  crew3: { tunic: "#7a6a4a", skin: "#c99067", cap: "#6a5a44", moustache: "#2a1e14" }, // ground crew: tan, cap, moustache
  crowdM: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#3b2a20", cap: "#2a2a30" }, // Manhattan onlooker: brown coat, dark hat
  crowdF: { tunic: "#6a4a5a", dress: "#6a4a5a", skin: "#f8dcc0", hair: "#1a1210" }, // onlooker: mauve dress, dark hair
  crowdM2: { tunic: "#2e4a5a", skin: "#ecd0b6", hair: "#8a8a8a", cap: "#3a3a44" }, // onlooker: blue coat, grey hair, cap
  crowdF2: { tunic: "#3a6a3a", dress: "#3a6a3a", skin: "#e8c8a0", hair: "#6b3b1e" }, // onlooker: green dress, brown hair
  // Mount St. Helens / Harry R. Truman — 1980 Washington. Truman, 83: the
  // lodge keeper — brown jacket, grey hair, grey moustache, wide-brim brown
  // hat (slouch). He is NOT President Harry S. Truman: no suit, no bow tie,
  // nothing presidential. Johnston: USGS volcanologist in khaki field
  // clothes + cap (glasses NOT verified — none drawn). The reporter: dark
  // jacket + tie, notepad (opts.notebook) in hand. The roadblock officer
  // reuses 'guard' (dark uniform, peaked cap).
  truman: { tunic: "#6a4a3a", skin: "#f5c9a0", hair: "#8a8a8a", moustache: "#8a8a8a", slouch: "#5a4632" }, // Harry R. Truman, 83: lodge keeper, grey hair + moustache, brown wide-brim hat
  johnston: { tunic: "#7a6a44", skin: "#f5c9a0", hair: "#3b2a20", cap: "#6a5a3a" }, // David A. Johnston: USGS field shirt, khaki cap
  reporter: { tunic: "#3a3a44", skin: "#f5c9a0", hair: "#2b211c", tie: "#7a2a2a" }, // 1980 reporter: dark jacket, dark red tie, notepad
  // Halifax Explosion / Vincent Coleman — 1917 Halifax. Coleman, 45: railway
  // dispatcher — dark jacket + tie, grey-flecked hair, dark moustache. No cap
  // indoors (dispatchers wore none at the key); spectacles NOT verified — none
  // drawn. Lovett, chief clerk: dark jacket + tie, dark hair, moustache.
  // The unnamed sailor reuses 'oscar' (navy, white cap); the Rockingham
  // passengers reuse 'passenger' / 'passengerF'; the conductor reuses 'guard'.
  coleman: { tunic: "#2e3440", skin: "#f5c9a0", hair: "#6a6a62", moustache: "#3b2a20", tie: "#7a2a2a" }, // Patrick Vincent Coleman, 45: dark railway jacket, grey-flecked hair, dark moustache, dark red tie
  lovett: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#2b211c", moustache: "#2b211c", tie: "#4a4a5a" }, // William Lovett, chief clerk: dark jacket, dark hair + moustache, grey-blue tie
  // SS Sultana — 1865 Mississippi. Mason, captain: navy coat, peaked cap,
  // dark moustache (no beard — not verified). Union soldiers: dark blue
  // coat + forage cap. Boilermaker: brown work shirt, apron, dark cap,
  // moustache, hammering the patch.
  mason: { tunic: "#1e2e4a", skin: "#f5c9a0", peaked: "#1e2e4a", moustache: "#3b2a20", hair: "#3b2a20" }, // Captain J. Cass Mason: navy coat, peaked cap, dark moustache
  union: { tunic: "#2e4a7a", skin: "#f5c9a0", cap: "#2e4a7a" }, // Union soldier, 1865: dark blue coat, blue forage cap
  boilermaker: { tunic: "#5a4a3a", skin: "#e8c8a0", cap: "#3a3a44", apron: "#d8c9a6", moustache: "#2a1e14" }, // Vicksburg boilermaker: brown work shirt, apron, dark cap, moustache
  // Great Fire of London / Samuel Pepys — 1666 London. Pepys, 33: Clerk of the
  // Acts — dark brown coat, white cravat (tie), dark hair, moustache. King
  // Charles II: royal-blue coat, crimson cape, long dark hair, moustache, gold
  // crown (O.crown — new headgear, drawn after the wig block). Sir William
  // Penn: the Seething Lane neighbour — dark grey coat, grey hair, grey beard.
  pepys: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", tie: "#e8e4d8" }, // Samuel Pepys, 33: dark coat, white cravat, dark hair + moustache
  king: { tunic: "#2e3a6a", cape: "#7a1e28", skin: "#f5c9a0", hair: "#1a1210", moustache: "#1a1210", crown: true }, // King Charles II: royal blue, crimson cape, long dark hair, gold crown
  penn: { tunic: "#3a3a44", skin: "#f5c9a0", hair: "#8a8a8a", beard: "#c9c9c9" }, // Sir William Penn: dark grey coat, grey hair + beard
  // Galveston Hurricane / Isaac Cline — 1900 Texas. Cline, 38: chief meteorologist
  // at the Galveston Weather Bureau — dark suit, white shirt + dark red tie, dark
  // hair, dark moustache, round spectacles (O.glasses + O.tie, as spencer's).
  // His three daughters (shot 11, s 0.55, unnamed — the fact pack names no
  // daughters): simple dresses in muted blue / rose / green, dark hair.
  cline: { tunic: "#2e3440", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", glasses: true, tie: "#7a2a2a" }, // Isaac Cline, 38: dark suit, dark red tie, spectacles
  girl1: { tunic: "#4a6a8a", dress: "#4a6a8a", skin: "#f8dcc0", hair: "#3b2a20" }, // eldest daughter: muted blue dress, dark hair
  girl2: { tunic: "#8a5a5a", dress: "#8a5a5a", skin: "#f8dcc0", hair: "#1a1210" }, // middle daughter: rose dress, dark hair
  girl3: { tunic: "#5a7a4a", dress: "#5a7a4a", skin: "#f8dcc0", hair: "#2b211c" }, // youngest daughter: green dress, dark hair
  // Minnie Freeman — 1888 Nebraska. Minnie, 19: the
  // young teacher — dark slate dress, brown hair, dark shawl (cape). teacher2:
  // the Plainview teacher (unnamed in the script) — dark red-brown dress, black
  // hair. The 13 pupils are unnamed (fact pack: no names verified) — children
  // of mixed sizes in varied coat colours so all 13 read apart in the huddle
  // (S6) and the single-file line (S8). s 0.6-0.8 in story.js.
  minnie: { tunic: "#3f3a4a", dress: "#3f3a4a", skin: "#f5c9a0", hair: "#5a3a22", cape: "#2e2a3a" }, // Minnie Freeman, 19: dark slate dress, brown hair, dark shawl
  teacher2: { tunic: "#5a3a34", dress: "#5a3a34", skin: "#ecd0b6", hair: "#1a1210" }, // the Plainview teacher: dark red-brown dress, black hair
  childR: { tunic: "#8a3a2a", skin: "#f8dcc0", hair: "#3b2a20", cap: "#7a2a22" }, // pupil: red coat + cap
  childG: { tunic: "#3a6a3a", skin: "#f5c9a0", hair: "#6b4a2a" }, // pupil: green coat
  childBr: { tunic: "#6a4a2a", skin: "#e8c8a0", hair: "#2b211c", cap: "#5a3a22" }, // pupil: brown coat + cap
  childGr: { tunic: "#6a6a6e", skin: "#f8dcc0", hair: "#4a3520" }, // pupil: grey coat
  childY: { tunic: "#a88a2a", skin: "#f5c9a0", hair: "#3b2a20" }, // pupil: mustard coat
  childP: { tunic: "#6a4a7a", dress: "#6a4a7a", skin: "#f8dcc0", hair: "#1a1210" }, // pupil: purple dress
  childO: { tunic: "#a85a2a", skin: "#e8c8a0", hair: "#6b3b1e" }, // pupil: rust coat
  childB2: { tunic: "#3a5a8a", dress: "#3a5a8a", skin: "#f8dcc0", hair: "#6b3b1e" }, // pupil: blue dress
  // St. Francis Dam — 1928 California. Mulholland, 72: dark suit + tie, grey
  // hair, grey moustache; hat variant wears a dark slouch hat outdoors.
  // Harnischfeger the dam keeper: work shirt, cap, moustache.
  mulholland: { tunic: "#2a2a30", skin: "#f0d0b0", hair: "#c9c9c9", moustache: "#c9c9c9", tie: "#5a2a2a" },
  mulhollandHat: { tunic: "#2a2a30", skin: "#f0d0b0", hair: "#c9c9c9", moustache: "#c9c9c9", tie: "#5a2a2a", slouch: "#3a3230" },
  keeper: { tunic: "#5a6a4a", skin: "#e8c8a0", cap: "#4a4238", moustache: "#3b2a20" },
  investigator: { tunic: "#3a3a44", skin: "#f5c9a0", hair: "#3b2a20", tie: "#2a4a6a", cap: "#2a2a30" },
  investigator2: { tunic: "#6a5a44", skin: "#ecd0b6", hair: "#6a6a5a", moustache: "#4a3020", tie: "#7a2a2a" },
  // Phineas Gage — 1848 Vermont railroad foreman, 25: rust-red work shirt, dark hair.
  // opts.bandage draws a white head wrap (aftermath only, no wound/blood ever).
  gage: { tunic: "#8a3a2a", skin: "#f5c9a0", hair: "#2b211c" },
  gageHat: { tunic: "#8a3a2a", skin: "#f5c9a0", hair: "#2b211c", slouch: "#5a4632" },
  gworker1: { tunic: "#4a5a6a", skin: "#e8c8a0", cap: "#3a3a44", moustache: "#3b2a20" },
  gworker2: { tunic: "#5d6e3a", skin: "#d9a06a", slouch: "#8a7a4a" },
  gworker3: { tunic: "#6a5a44", skin: "#ecd0b6", cap: "#7a2a2a", beard: "#4a3520" },
  doctor: { tunic: "#2a2a34", skin: "#f0d0b0", hair: "#8a8a8a", moustache: "#8a8a8a", tie: "#e8e4d8" },
  friend1: { tunic: "#3a4a5a", skin: "#f5c9a0", hair: "#4a3520", cap: "#2e3a4a" },
  friend2: { tunic: "#5a4a6a", skin: "#e8c8a0", hair: "#1a1210", moustache: "#1a1210" },
  bobby: { tunic: "#b8282b", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", tie: "#d9a845" },
  bobbyOld: { tunic: "#2e3440", skin: "#f0d0b0", hair: "#c9c9c9", moustache: "#c9c9c9", tie: "#7a1e28" },
  poonSteward: { tunic: "#f2f2ee", skin: "#e8b88a", hair: "#1a1210", apron: "#e8e0d0", tie: "#2a2a34" },
  poon: { tunic: "#4a6a72", skin: "#e0a878", hair: "#1a1210" },
  fisher1: { tunic: "#c96a3a", skin: "#a06a42", cap: "#7a5a34", moustache: "#241a12" },
  fisher2: { tunic: "#3a7a5a", skin: "#8a5a3a", hair: "#1a1210" },
  fisher3: { tunic: "#d9a441", skin: "#96603a", cap: "#5a4a3a" },
  kingGeorge: { tunic: "#2e3a6a", cape: "#7a1e28", skin: "#f5c9a0", hair: "#6a6a62", crown: true },
  boss: { tunic: "#1e1e26", skin: "#f0d0b0", hair: "#6a6a6a", moustache: "#6a6a6a", tie: "#7a1e28" },
  ann: { tunic: "#4a6a8a", dress: "#4a6a8a", skin: "#f5c9a0", hair: "#4a2e1e" },
  mother: { tunic: "#7a5a6a", dress: "#7a5a6a", skin: "#ecd0b6", hair: "#9a9a92" },
  landlady: { tunic: "#5a3a2a", dress: "#5a3a2a", skin: "#f0d0b0", hair: "#6a6a62", glasses: true },
  eugene: { tunic: "#4a5a4a", skin: "#e8c8a0", hair: "#2b211c", cap: "#3a4a3a" },
  larry: { tunic: "#b84a32", skin: "#f5c9a0", hair: "#4a3520", glasses: true },
  police: { tunic: "#24304e", skin: "#e8c8a0", cap: "#24304e", hair: "#2b211c" },
  neighbour: { tunic: "#3a7a5a", skin: "#ecd0b6", hair: "#6b3b1e" },
  neighbourF: { tunic: "#c96a8a", dress: "#c96a8a", skin: "#f8dcc0", hair: "#1a1210" },
  violet: { tunic: "#26324e", dress: "#26324e", skin: "#f5c9a0", hair: "#4a2e1e", apron: "#f2f2ee", tie: "#f2f2ee" },
  violetNurse: { tunic: "#3a5a8a", dress: "#3a5a8a", skin: "#f5c9a0", hair: "#4a2e1e", apron: "#f2f2ee", tie: "#f2f2ee" },
  nurse2: { tunic: "#f2f2ee", dress: "#f2f2ee", skin: "#ecd0b6", hair: "#1a1210", apron: "#d8e2ea", tie: "#c02828" },
  violetOld: { tunic: "#26324e", dress: "#26324e", skin: "#f0d0b0", hair: "#b8b0a4", apron: "#f2f2ee", tie: "#f2f2ee" },
  annie: { tunic: "#4a2e3e", dress: "#5a3648", skin: "#f0d0b0", hair: "#b8b0a4", bun: true, apron: "#e8dcc0" }, // Annie Edson Taylor, 63: burgundy period dress, grey hair bun
  friendM: { tunic: "#3a4a3a", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", cap: "#2e3a2e" },
  friendM2: { tunic: "#5a4632", skin: "#e8c8a0", hair: "#2b211c", beard: "#4a3520" },
  // Lituya Bay megatsunami — 1958 Alaska. Howard Ulrich, 55: fisherman, dark
  // blue work shirt, dark cap, dark hair (no moustache — not verified). His
  // seven-year-old son is UNNAMED (fact pack: do not name him) — 'son', drawn
  // small (s 0.62 in story.js). Orville and Mickey Wagner, the young couple
  // lost on the Sunmore: plain work shirt + cap / rose dress, dark hair.
  // opts.preserver draws the white-and-orange life ring in the right hand
  // (shot 6: Ulrich hands it to his son).
  ulrich: { tunic: "#3a4a5a", skin: "#f5c9a0", hair: "#3b2a20", cap: "#2e3a44" },
  son: { tunic: "#5a6a8a", skin: "#f8dcc0", hair: "#6b4a2a" },
  wagnerM: { tunic: "#4a5a3a", skin: "#f5c9a0", hair: "#2b211c", cap: "#3a3a34" },
  wagnerF: { tunic: "#8a5a5a", dress: "#8a5a5a", skin: "#f8dcc0", hair: "#1a1210" },
  // Iroquois Theatre fire — 1903 Chicago. Eddie Foy, 47: star comedian of
  // Mr. Bluebeard, on stage in costume urging calm. Bright red stage coat,
  // white shirt front + tie, dark hair, dark moustache (fact pack: Foy stayed
  // on stage in costume). Audience: reuse civA/civB/civC/child/passenger/
  // passengerF/mary/townM/townF/schoolgirl at small scale, seated.
  foy: { tunic: "#8a2a3a", skin: "#f5c9a0", hair: "#2b211c", moustache: "#2b211c", tie: "#f2f2ee" },
  // Demon core — Los Alamos 1945-46. Daghlian, 24: pale shirt, dark tie, dark
  // hair. Slotin, 35: grey-blue shirt, dark red tie, dark hair, spectacles.
  daghlian: { tunic: "#d8d4c8", skin: "#f5c9a0", hair: "#2b211c", tie: "#3a3a5a" },
  slotin: { tunic: "#aeb8c4", skin: "#f5c9a0", hair: "#1a1210", tie: "#7a2a2a", glasses: true },
  patientGown: { tunic: "#cfd8dc", skin: "#f0d0b0", hair: "#2b211c" },
  // Hiroo Onoda — Lubang jungle 1944-1974. Young officer: khaki uniform, peaked
  // cap. Old Onoda: tattered olive, grey beard + hair, worn cap. Comrades vary.
  // Suzuki 1974: civilian jacket + cap. Taniguchi: dark suit, grey hair/moustache.
  onodaYoung: { tunic: "#7a7448", skin: "#e8c8a0", peaked: "#6a643e", hair: "#1a1210" },
  onodaOld: { tunic: "#6a6a44", skin: "#d9a878", cap: "#5a5a3a", hair: "#8a8a7a", beard: "#9a9a8c" },
  comrade1: { tunic: "#8a7a4a", skin: "#e8c8a0", cap: "#7a6a3e" },
  comrade2: { tunic: "#6f6a42", skin: "#d9a878", cap: "#5f5a36", moustache: "#2b211c" },
  comrade3: { tunic: "#7d7046", skin: "#ecd0b6", hair: "#1a1210" },
  suzuki: { tunic: "#8a4a32", skin: "#f0d0b0", hair: "#241a12", cap: "#3a4a5a" },
  taniguchi: { tunic: "#2e3440", skin: "#f0d0b0", hair: "#8a8a8a", moustache: "#8a8a8a", tie: "#7a2a2a" },
  // Nicholas Alkemade — RAF Lancaster rear gunner, March 1944. Blue-grey
  // battledress, brown flying cap, soot-smudged face. Crew vary; German
  // interrogator in field-grey peaked cap, guard plain grey.
  alkemade: { tunic: "#4a5a6e", skin: "#f5c9a0", cap: "#5a4230", hair: "#3b2a20", soot: true },
  alkemadeClean: { tunic: "#4a5a6e", skin: "#f5c9a0", cap: "#5a4230", hair: "#3b2a20" },
  crew1: { tunic: "#54657a", skin: "#e8c8a0", cap: "#4a3828" },
  crew2: { tunic: "#42536a", skin: "#ecd0b6", hair: "#1a1210", moustache: "#2b211c" },
  crew3: { tunic: "#5a6a7e", skin: "#f0d0b0", cap: "#6a4a30" },
  crew4: { tunic: "#4e5e72", skin: "#e8c8a0", hair: "#6b4a2a" },
  crew5: { tunic: "#46586e", skin: "#f5c9a0", cap: "#3e3022", moustache: "#4a3020" },
  crew6: { tunic: "#58687c", skin: "#ecd0b6", hair: "#8a6a3a" },
  interrogator: { tunic: "#5a5e52", skin: "#f0d0b0", peaked: "#4a4e42", moustache: "#2b211c", tie: "#2e2e2e" },
  guard: { tunic: "#6a6e62", skin: "#e8c8a0", cap: "#54584c" },
  // Stanislav Petrov — Soviet duty officer 1983: green tunic, dark hair, tie.
  petrov: { tunic: "#4a5a3e", skin: "#f0d0b0", hair: "#2b211c", tie: "#3a3a2a" },
  operator1: { tunic: "#54624a", skin: "#e8c8a0", hair: "#1a1210" },
  operator2: { tunic: "#42503a", skin: "#ecd0b6", hair: "#6b4a2a", moustache: "#4a3020" },
  superior: { tunic: "#3e4a34", skin: "#f0d0b0", peaked: "#35402c", hair: "#8a8a8a", moustache: "#8a8a8a", tie: "#2e2e2e" },
  // Wojtek — Polish 22nd Artillery Supply Company, 1942-47: khaki battledress,
  // side caps; officer peaked cap. Local man in Iran: plain tunic + cap.
  pol1: { tunic: "#7a7448", skin: "#f5c9a0", cap: "#6a643e", moustache: "#3b2a20" },
  pol2: { tunic: "#6f6a42", skin: "#e8c8a0", cap: "#5f5a36", hair: "#2b211c" },
  pol3: { tunic: "#837a4e", skin: "#ecd0b6", cap: "#71683f", moustache: "#4a3020" },
  polOfficer: { tunic: "#655e3a", skin: "#f0d0b0", peaked: "#55502f", moustache: "#2b211c", tie: "#3a3a2a" },
  local1: { tunic: "#8a6a4a", skin: "#c99067", cap: "#e8dcc0", beard: "#2b211c" },
  keeper: { tunic: "#4a5a44", skin: "#f5c9a0", cap: "#3e4a38", moustache: "#6a6a5a" },
  // Franz Reichelt 1912 Paris: tailor dark suit+moustache; police peaked cap;
  // onlookers/press bowler-ish caps; dummy plain grey mannequin.
  franz: { tunic: "#3a3f4a", skin: "#f5c9a0", hair: "#2b211c", moustache: "#2b211c", tie: "#7a2a2a" },
  police: { tunic: "#2e3a5a", skin: "#f0d0b0", peaked: "#24304c", moustache: "#3b2a20", tie: "#1e2436" },
  onlooker1: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#4a3a2a", moustache: "#4a3520" },
  onlooker2: { tunic: "#5a4a6a", dress: "#5a4a6a", skin: "#f8dcc0", hair: "#6b3b1e" },
  press: { tunic: "#4a4a42", skin: "#ecd0b6", cap: "#2e2e2a", moustache: "#2b211c" },
  dummy: { tunic: "#9a958c", skin: "#c8c0b0", hair: "#8a857c" },
  // John Snow / Broad Street 1854: Snow dark frock coat; brewery workers aprons+caps;
  // doctors dark coats; parish officials grey hair+ties; workman cap+apron.
  snow: { tunic: "#2e2a33", skin: "#f5c9a0", hair: "#3b2a20", tie: "#5a2a3a" },
  brew1: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#d8c9a6", moustache: "#4a3520" },
  brew2: { tunic: "#5a4a3a", skin: "#f5c9a0", cap: "#4a3a2a", apron: "#cbb894" },
  brew3: { tunic: "#4a5a52", skin: "#ecd0b6", hair: "#6b4a2a", apron: "#d8c9a6", moustache: "#6b4a2a" },
  doctor1: { tunic: "#26262e", skin: "#f0d0b0", hair: "#6a6a5a", tie: "#1e1e26", moustache: "#6a6a5a" },
  doctor2: { tunic: "#3a3a44", skin: "#e8c8a0", hair: "#2b211c", tie: "#4a2a2a" },
  residentF: { tunic: "#5a3a4a", dress: "#6a4a5a", skin: "#f8dcc0", hair: "#3b2a20", apron: "#e8e0d0" },
  residentM: { tunic: "#4a4238", skin: "#e8c8a0", cap: "#3a322a", moustache: "#3b2a20" },
  mournerF: { tunic: "#2a2226", dress: "#2a2226", skin: "#ecd0b6", hair: "#1a1210" },
  official1: { tunic: "#1e1e26", skin: "#f0d0b0", hair: "#8a8a8a", tie: "#2e2e3a", moustache: "#8a8a8a" },
  official2: { tunic: "#2e2a3a", skin: "#e8c8a0", hair: "#4a4038", tie: "#5a2a2a" },
  workman: { tunic: "#5d4a36", skin: "#d9a06a", cap: "#6a5638", apron: "#8a7a5c", moustache: "#2b211c" },
  // Jeanne Calment / Arles viager 1965-97: Jeanne grey hair, plum dress, dark shawl (cape);
  // Raffray dark suit+tie+cap, older grey; family; nurse white+cap.
  jeanne: { tunic: "#5a3a5e", dress: "#5a3a5e", skin: "#f8dcc0", hair: "#c9c9c9", cape: "#3e2a44", glasses: true },
  jeanneOld: { tunic: "#4a3a52", dress: "#4a3a52", skin: "#f8dcc0", hair: "#e8e8e8", cape: "#33263a", glasses: true },
  raffray: { tunic: "#2e3440", skin: "#f0d0b0", hair: "#3b2a20", tie: "#7a2a2a", cap: "#2e3440" },
  raffrayOld: { tunic: "#3a3a42", skin: "#ecd0b6", hair: "#9a9a92", tie: "#4a2a2a", cap: "#3a3a42", moustache: "#9a9a92" },
  familyM: { tunic: "#4a5a4a", skin: "#e8c8a0", hair: "#6b4a2a", tie: "#2e4a3a" },
  familyF: { tunic: "#7a4a3a", dress: "#7a4a3a", skin: "#f8dcc0", hair: "#3b2a20" },
  nurseJC: { tunic: "#f2f2ee", dress: "#dfe8ee", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#ffffff", apron: "#ffffff" },
  // Mary Anning / Lyme Regis 1811-1823: young Mary rust dress+apron+straw bonnet-cap;
  // Joseph cap+apron; mother dark dress; visitors/buyer; gentlemen experts; adult Mary; bronze statue.
  maryYoung: { tunic: "#8a4a3a", dress: "#8a4a3a", skin: "#f8dcc0", hair: "#4a2c1a", cap: "#d9b878", apron: "#e8e0d0" },
  joseph: { tunic: "#5a4a38", skin: "#e8c8a0", hair: "#3b2a20", cap: "#6a5638", apron: "#cbb894" },
  motherMA: { tunic: "#3e3444", dress: "#3e3444", skin: "#ecd0b6", hair: "#6a5a4a", apron: "#d8c9a6" },
  visitorM: { tunic: "#2e3a4a", skin: "#f0d0b0", hair: "#2b211c", tie: "#7a2a2a", cap: "#2e3440" },
  visitorF: { tunic: "#5a6a7a", dress: "#5a6a7a", skin: "#f8dcc0", hair: "#6b3b1e", cap: "#c8a8b8" },
  buyerMA: { tunic: "#26262e", skin: "#f0d0b0", hair: "#8a8a8a", tie: "#2e2e3a", moustache: "#8a8a8a" },
  expert1: { tunic: "#1e1e26", skin: "#f0d0b0", hair: "#c9c9c9", tie: "#2e2e3a", beard: "#e8e8e8", glasses: true },
  expert2: { tunic: "#2e2a3a", skin: "#e8c8a0", hair: "#4a4038", tie: "#5a2a2a", moustache: "#4a4038" },
  expert3: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#2b211c", tie: "#1e2436", glasses: true },
  maryAdult: { tunic: "#4a3a4e", dress: "#4a3a4e", skin: "#f5d8bc", hair: "#3b2416", cap: "#8a7a5c", apron: "#e0d4bc", cape: "#33263a" },
  statueMA: { tunic: "#7a5a34", dress: "#7a5a34", skin: "#9a743e", hair: "#6e5028", cap: "#8a683a", apron: "#a07c44", cape: "#5e4426" },
  // Robert Smalls / Charleston 1862: Smalls in captain's navy coat + broad straw
  // slouch hat; Hannah + crew + families Black; white officers grey, Union navy.
  smalls: { tunic: "#24344e", skin: "#6b4026", hair: "#14100c", slouch: "#d9b878", tie: "#1a2436" },
  smallsOld: { tunic: "#1e1e26", skin: "#6b4026", hair: "#c9c9c9", beard: "#d8d8d8", tie: "#5a2a2a" },
  hannah: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#7a4a2c", hair: "#14100c", cap: "#c8b088", apron: "#e8e0d0" },
  crew1: { tunic: "#5a4a36", skin: "#5e3822", hair: "#14100c", cap: "#6a5638", apron: "#8a7a5c" },
  crew2: { tunic: "#3f5a52", skin: "#7a4a2c", hair: "#14100c", cap: "#4a3a2a" },
  famM: { tunic: "#4a3a2e", skin: "#6b4026", hair: "#14100c", cap: "#7a6a4a" },
  famF: { tunic: "#3e5a6a", dress: "#3e5a6a", skin: "#7a4a2c", hair: "#14100c", cap: "#a87c5a", apron: "#d8c9a6" },
  childRS: { tunic: "#c46a3a", skin: "#6b4026", hair: "#14100c" },
  officer1: { tunic: "#5a5e66", skin: "#f0d0b0", hair: "#3b2a20", cap: "#4a4e56", tie: "#2e2e3a", moustache: "#3b2a20" },
  officer2: { tunic: "#6a6e76", skin: "#e8c8a0", hair: "#6a5a4a", cap: "#54585f", beard: "#6a5a4a" },
  unionOff: { tunic: "#1e2e4e", skin: "#f0d0b0", hair: "#2b211c", cap: "#1a2742", tie: "#141c2e", beard: "#2b211c" },
  congress1: { tunic: "#26262e", skin: "#f0d0b0", hair: "#8a8a8a", tie: "#2e2e3a", moustache: "#8a8a8a" },
  congress2: { tunic: "#2e2a3a", skin: "#e8c8a0", hair: "#4a4038", tie: "#5a2a2a" },
  // Ada Blackjack / Wrangel Island 1921-23: Ada Inupiaq seamstress, dark hair,
  // rust-brown fur-trimmed parka (cape = fur shoulder trim); four expedition men
  // in 1920s Arctic parkas, fur caps, beards. Respectful, no caricature.
  ada: { tunic: "#8a5a34", dress: "#8a5a34", skin: "#b07a52", hair: "#14100c", cape: "#e6d7bc" },
  knight: { tunic: "#5a5e4a", skin: "#e8c8a0", cap: "#4a4234", beard: "#6a4a2a", cape: "#454a38" },
  man1: { tunic: "#6e5236", skin: "#f0d0b0", cap: "#5a4230", beard: "#3b2a20", cape: "#54402a" },
  man2: { tunic: "#3f4a5a", skin: "#ecd0b6", cap: "#323a44", moustache: "#2b211c", cape: "#2e3642" },
  man3: { tunic: "#7a3a34", skin: "#e8c8a0", cap: "#5e2e2a", moustache: "#4a3520", cape: "#5c2c28" },
  sailorAB: { tunic: "#2e3a4a", skin: "#f0d0b0", cap: "#24303e", beard: "#4a3520" },
  // Henry "Box" Brown 1848-49: Black man in 1840s work clothes; wife Nancy + children;
  // helpers Samuel A. Smith (white shoemaker), James C. A. Smith (free Black man), McKim. Respectful, no caricature.
  henry: { tunic: "#5a4632", skin: "#6b4026", hair: "#14100c" },
  henryLight: { tunic: "#b08a5a", skin: "#7a4a2c", hair: "#14100c" },
  henryFine: { tunic: "#2e2a3a", skin: "#6b4026", hair: "#14100c", tie: "#7a2a2a" },
  nancy: { tunic: "#6a3a4a", dress: "#6a3a4a", skin: "#7a4a2c", hair: "#14100c", cap: "#e8dcc0", apron: "#e8e0d0" },
  childA: { tunic: "#4a6a7a", skin: "#6b4026", hair: "#14100c" },
  childB: { tunic: "#a86a3a", dress: "#a86a3a", skin: "#7a4a2c", hair: "#14100c" },
  childC: { tunic: "#5d6e3a", skin: "#5e3822", hair: "#14100c" },
  samuel: { tunic: "#3f4a3a", skin: "#f0d0b0", hair: "#4a3520", moustache: "#4a3520" },
  jamesSmith: { tunic: "#2e3a4a", skin: "#5e3822", hair: "#14100c", tie: "#8a2a2a" },
  mckim: { tunic: "#26262e", skin: "#f0d0b0", hair: "#3b2a20", moustache: "#3b2a20", tie: "#2e2e3a" },
  phil1: { tunic: "#4a3a2e", skin: "#ecd0b6", hair: "#6a5a4a", moustache: "#6a5a4a" },
  phil2: { tunic: "#35424e", skin: "#e8c8a0", cap: "#2e343c" },
  driver: { tunic: "#6a5a44", skin: "#f0d0b0", cap: "#4a3a28", moustache: "#2b211c" },
  porter: { tunic: "#7a4a2e", skin: "#5e3822", cap: "#3a2c1c" },
  // Ignaz Semmelweis, Vienna 1846-65: dark frock coat, brown hair, moustache;
  // doctors in dark coats + white aprons, midwives/mothers in period dress.
  semmelweis: { tunic: "#2e3440", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", tie: "#7a2a2a" },
  semmelweisOld: { tunic: "#3a3a40", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#9a9a9a", tie: "#4a4a52" },
  kolletschka: { tunic: "#4a3a2e", skin: "#f0d0b0", hair: "#6a4a2a", moustache: "#6a4a2a", apron: "#e8e0d0" },
  kolletschkaPale: { tunic: "#e8e0d0", skin: "#e8d8c8", hair: "#6a4a2a", moustache: "#6a4a2a" },
  doctor1: { tunic: "#26262e", skin: "#f0d0b0", hair: "#2b211c", apron: "#f2f2ee", tie: "#2e2e3a" },
  doctor2: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#c9c9c9", apron: "#e8e0d0" },
  doctor3: { tunic: "#2e3a4a", skin: "#e8c8a0", hair: "#6a5a4a", moustache: "#6a5a4a", apron: "#f2f2ee" },
  student: { tunic: "#5a4a3a", skin: "#f5c9a0", hair: "#c9a227", apron: "#e8e0d0" },
  midwife: { tunic: "#3f6a5a", dress: "#3f6a5a", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#f2f2ee", apron: "#f2f2ee" },
  midwife2: { tunic: "#6a4a6a", dress: "#6a4a6a", skin: "#ecd0b6", hair: "#1a1210", cap: "#e8dcc0", apron: "#e8e0d0" },
  mother1: { tunic: "#8a5a6a", dress: "#8a5a6a", skin: "#f8dcc0", hair: "#6b3b1e" },
  mother2: { tunic: "#5a6a8a", dress: "#5a6a8a", skin: "#ecd0b6", hair: "#1a1210" },
  mother3: { tunic: "#7a6a4a", dress: "#7a6a4a", skin: "#f5c9a0", hair: "#c9a227" },
  colleague1: { tunic: "#1e1e26", skin: "#f0d0b0", hair: "#c9c9c9", beard: "#e8e8e8", tie: "#2e2e3a", glasses: true },
  colleague2: { tunic: "#2e2a3a", skin: "#e8c8a0", hair: "#4a4038", tie: "#5a2a2a", moustache: "#4a4038" },
  keeper: { tunic: "#3f4a3a", skin: "#e8c8a0", cap: "#2e3a2e", moustache: "#2b211c" },
  scientist: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#3b2a20", beard: "#3b2a20", tie: "#2e4a6a" },  // Cher Ami 1918: US doughboys olive drab + caps, Whittlesey officer peaked cap,
  // French officer horizon blue, signalman, museum curator/visitor.
  whittlesey: { tunic: "#5a5a38", skin: "#f0d0b0", peaked: "#4a4a2e", moustache: "#4a3520" },
  doughboy1: { tunic: "#6a6a42", skin: "#e8c8a0", cap: "#5a5a38" },
  doughboy2: { tunic: "#5d6038", skin: "#c99067", cap: "#4f5232", moustache: "#2b211c" },
  doughboy3: { tunic: "#71704a", skin: "#f0d0b0", cap: "#5a5a38", hair: "#6a4a2a" },
  doughboy4: { tunic: "#65653e", skin: "#8a5a3a", cap: "#52522f" },
  signalman: { tunic: "#4f5a3a", skin: "#e8c8a0", cap: "#424e30", moustache: "#3b2a20" },
  frenchOfficer: { tunic: "#3a4a6a", skin: "#f0d0b0", peaked: "#2e3c58", moustache: "#2b211c" },
  curator: { tunic: "#2e3440", dress: "#2e3440", skin: "#f5c9a0", hair: "#3b2a20", glasses: true },
  visitor: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#96603a", hair: "#1a1210" },
  // Grace Darling 1838: Grace dark dress + apron, William keeper, mother, survivors, crew.
  grace: { tunic: "#3a3a5a", dress: "#3a3a5a", skin: "#f8dcc0", hair: "#4a2e1c", apron: "#e8e0d0" },
  graceNight: { tunic: "#e8e0d0", dress: "#e8e0d0", skin: "#f8dcc0", hair: "#4a2e1c", cap: "#f2f2ee" },
  william: { tunic: "#2e3a4a", skin: "#e8c8a0", cap: "#1e2a3a", beard: "#8a8a8a", hair: "#8a8a8a" },
  mother: { tunic: "#5a3a4a", dress: "#5a3a4a", skin: "#f0d0b0", hair: "#9a9a9a", apron: "#d8cbb0" },
  sarah: { tunic: "#7a4a3a", dress: "#7a4a3a", skin: "#ecd0b6", hair: "#2b211c", cap: "#a85a4a" },
  survivor1: { tunic: "#4a5a6a", skin: "#f0d0b0", hair: "#3b2a20" },
  survivor2: { tunic: "#6a5a3a", skin: "#e8c8a0", cap: "#5a4a2e", moustache: "#3b2a20" },
  survivor3: { tunic: "#3f5a4a", skin: "#d9a06a", hair: "#1a1210" },
  survivor4: { tunic: "#5a4a6a", dress: "#5a4a6a", skin: "#f5c9a0", hair: "#6b3b1e" },
  survivor5: { tunic: "#7a3a3a", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#8a8a8a" },
  survivor6: { tunic: "#2e4a5a", skin: "#c99067", cap: "#243a4a" },
  survivor7: { tunic: "#8a6a3a", dress: "#8a6a3a", skin: "#f8dcc0", hair: "#c9a227" },
  survivor8: { tunic: "#4a4a3a", skin: "#f0d0b0", hair: "#5a4a2a", moustache: "#5a4a2a" },
  survivor9: { tunic: "#3a6a7a", skin: "#e8c8a0", hair: "#2b211c" },
  crew1: { tunic: "#2a3a5a", skin: "#e8c8a0", cap: "#1e2e4a", moustache: "#2b211c" },
  crew2: { tunic: "#3a4a3a", skin: "#f0d0b0", cap: "#2e3a2e" },
  gdVisitor: { tunic: "#3a7a8a", skin: "#f5c9a0", hair: "#2b211c" },
  gdVisitorF: { tunic: "#a85a7a", dress: "#a85a7a", skin: "#96603a", hair: "#1a1210" },
  // Elisha Otis 1852-61: top hat + dark coat + beard; work variant apron; Crystal Palace crowd.
  otis: { tunic: "#23232e", skin: "#f0d0b0", hair: "#3b2a20", beard: "#3b2a20", topHat: "#17171c", tie: "#7a2a2a" },
  otisWork: { tunic: "#e8e0d0", skin: "#f0d0b0", hair: "#3b2a20", beard: "#3b2a20", apron: "#6a4a2e" },
  axeMan: { tunic: "#5a3a2a", skin: "#e8c8a0", cap: "#3a2a1e", moustache: "#2b211c", apron: "#c8b898" },
  eoCrowd1: { tunic: "#2e3a5a", skin: "#f5c9a0", topHat: "#23232e", moustache: "#3b2a20" },
  eoCrowd2: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#f8dcc0", hair: "#6b3b1e", cap: "#e8dcc0" },
  eoCrowd3: { tunic: "#3f5a4a", skin: "#c99067", hair: "#1a1210", tie: "#c9a227" },
  eoCrowd4: { tunic: "#5a4a7a", dress: "#5a4a7a", skin: "#96603a", hair: "#1a1210" },
  eoCrowd5: { tunic: "#6a5a3a", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#8a8a8a" },
  eoCrowd6: { tunic: "#8a5a3a", dress: "#8a5a3a", skin: "#f5c9a0", hair: "#c9a227", cap: "#f2e6c8" },
  eoCrowd7: { tunic: "#3a6a7a", skin: "#d9a06a", cap: "#2e4a5a" },
  eoCrowd8: { tunic: "#4a4a3a", skin: "#f0d0b0", hair: "#5a4a2a", moustache: "#5a4a2a" },
  eoWorker1: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#d8c9a6" },
  eoWorker2: { tunic: "#3f6a6f", skin: "#c99067", cap: "#2e4a4e", moustache: "#1a1210" },
  eoWorker3: { tunic: "#7a4a3a", skin: "#f5c9a0", hair: "#2b211c", apron: "#c8b898" },
  eoShop1: { tunic: "#a85a7a", dress: "#a85a7a", skin: "#f8dcc0", hair: "#4a2e1c", cap: "#f2e6c8" },
  eoShop2: { tunic: "#2e4a5a", skin: "#96603a", hair: "#1a1210", tie: "#c9a227" },
  // Charles Blondin 1859-97: cream acrobat suit, dark hair/moustache; blindfold + sack variants; old white-haired.
  blondin: { tunic: "#e8dcc0", skin: "#f0d0b0", hair: "#2b211c", moustache: "#2b211c", apron: "#b8282b" },
  blondinBlind: { tunic: "#e8dcc0", skin: "#f0d0b0", hair: "#2b211c", moustache: "#2b211c", apron: "#b8282b", blindfold: "#1a1a22" },
  blondinSack: { tunic: "#b8a078", dress: "#b8a078", skin: "#f0d0b0", hair: "#2b211c", moustache: "#2b211c" },
  blondinOld: { tunic: "#3a3a4a", skin: "#ecd0b6", hair: "#f2ede0", beard: "#f2ede0", blindfold: "#7a1e1e" },
  princeWales: { tunic: "#23232e", skin: "#f5c9a0", hair: "#4a3421", beard: "#4a3421", topHat: "#17171c", tie: "#c9a227" },
  // Matthew Webb 1875-83: red silk swimming costume + red swim cap, dark hair/moustache.
  webb: { tunic: "#c02028", skin: "#f0d0b0", hair: "#2b211c", moustache: "#2b211c", cap: "#c02028" },
  webbSuit: { tunic: "#c02028", dress: "#c02028", skin: "#f0d0b0", hair: "#2b211c", moustache: "#2b211c", cap: "#c02028" },
  sailorA: { tunic: "#2e3a5a", skin: "#e8c8a0", cap: "#f2f2ee", moustache: "#2b211c" },
  sailorB: { tunic: "#3a4a3a", skin: "#c99067", cap: "#2e3a2e" },
  // John "Babbacombe" Lee 1885-1945: young servant, middle-aged release, old lecturer.
  lee: { tunic: "#3a3f4a", skin: "#f0d0b0", hair: "#2b211c" },
  leeMid: { tunic: "#4a4238", skin: "#ecd0b6", hair: "#6a625a", beard: "#6a625a" },
  leeOld: { tunic: "#2e2a3a", skin: "#ecd0b6", hair: "#f2ede0", beard: "#f2ede0", tie: "#7a1e1e" },
  berry: { tunic: "#1e1e26", skin: "#e8c8a0", hair: "#1a1210", beard: "#1a1210", topHat: "#17171c" },
  jlJudge: { tunic: "#2a1e2e", skin: "#f0d0b0", wig: true },
  jlDoctor: { tunic: "#24303e", skin: "#f5c9a0", hair: "#8a8a8a", moustache: "#8a8a8a", glasses: true, tie: "#7a1e1e" },
  jlGuard: { tunic: "#1e2e4a", skin: "#e8c8a0", cap: "#1e2e4a", moustache: "#2b211c" },
  jlInvest: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#4a3421", beard: "#4a3421", tie: "#2e4a6a" },
  // Nellie Bly 1889: dark blue travelling dress/coat + hat; Bisland rust/burgundy.
  bly: { tunic: "#24365e", dress: "#24365e", skin: "#f8dcc0", hair: "#3b2a20", cap: "#1c2a4a" },
  bisland: { tunic: "#8a3a2a", dress: "#7a2e3a", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#5a2430" },
  verne: { tunic: "#3a3630", skin: "#ecd0b6", hair: "#d8d8d8", beard: "#e8e8e8", glasses: true, tie: "#5a2a2a" },
  nbClerk: { tunic: "#2e5a5a", skin: "#e8c8a0", hair: "#1a1210", cap: "#243f3f", moustache: "#1a1210" },
  fogg: { tunic: "#23232e", skin: "#f0d0b0", hair: "#2b211c", beard: "#2b211c", topHat: "#17171c", tie: "#c9a227" },
  nbCrowd1: { tunic: "#2e4a3a", skin: "#c99067", cap: "#243a2e", moustache: "#1a1210" },
  nbCrowd2: { tunic: "#a85a7a", dress: "#a85a7a", skin: "#f8dcc0", hair: "#4a2e1c", cap: "#f2e6c8" },
  nbCrowd3: { tunic: "#6a5a3a", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#8a8a8a" },
  nbCrowd4: { tunic: "#3a6a7a", dress: "#3a6a7a", skin: "#96603a", hair: "#1a1210" },
  // Kon-Tiki 1947: Thor khaki + blond beard; crew varied shirts/caps; experts suits.
  thor: { tunic: "#b8a888", skin: "#f0c8a0", hair: "#c8a858", beard: "#b89858" },
  ktCrew1: { tunic: "#7a4a2e", skin: "#e8b890", hair: "#2b211c", beard: "#2b211c" },
  ktCrew2: { tunic: "#3a5a7a", skin: "#f0d0b0", cap: "#24384e", moustache: "#4a3520" },
  ktCrew3: { tunic: "#5a6b3a", skin: "#d9a878", hair: "#1a1210" },
  ktCrew4: { tunic: "#8a3a2a", skin: "#f5c9a0", cap: "#f2e6c8", beard: "#6a4a2a" },
  ktCrew5: { tunic: "#4a4a5a", skin: "#c99067", hair: "#3b2a20", moustache: "#1a1210" },
  ktExpert1: { tunic: "#2e2e3a", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#8a8a8a", glasses: true, tie: "#7a1e1e" },
  ktExpert2: { tunic: "#3a3630", skin: "#f0d0b0", hair: "#d8d8d8", glasses: true, tie: "#24384e" },
  ktExpert3: { tunic: "#24303e", skin: "#e8c8a0", cap: "#1c2a3a", moustache: "#2b211c", tie: "#c9a227" },
  ktVis1: { tunic: "#7a2e5a", dress: "#7a2e5a", skin: "#f8dcc0", hair: "#4a2e1c" },
  ktVis2: { tunic: "#2e6a6a", skin: "#96603a", hair: "#1a1210" },
  ktVis3: { tunic: "#c9862a", dress: "#c9862a", skin: "#f5c9a0", hair: "#c8a858", cap: "#f2e6c8" },
  ktVis4: { tunic: "#3a5a3a", skin: "#ecd0b6", hair: "#6a625a", glasses: true },
  // Cliff Young 1983: grey-haired farmer in denim overalls; pros in neon singlets.
  cliff: { tunic: "#3a5a7a", skin: "#eec39a", hair: "#e8e4da" },
  cyPro1: { tunic: "#e83a6a", skin: "#f0c8a0", hair: "#2b211c", cap: "#f2e6c8" },
  cyPro2: { tunic: "#18b8c8", skin: "#c99067", hair: "#1a1210" },
  cyPro3: { tunic: "#f2c81e", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#e83a6a" },
  cyPro4: { tunic: "#7a3ae8", skin: "#96603a", hair: "#1a1210", moustache: "#1a1210" },
  cyOff: { tunic: "#2e3a4a", skin: "#ecd0b6", hair: "#8a8a8a", glasses: true, tie: "#b8282b" },
  cyCrowd1: { tunic: "#c85a2a", dress: "#c85a2a", skin: "#f8dcc0", hair: "#4a2e1c" },
  cyCrowd2: { tunic: "#2e7a4a", skin: "#e8b890", hair: "#2b211c", cap: "#24384e" },
  cyCrowd3: { tunic: "#a83a7a", dress: "#a83a7a", skin: "#d9a878", hair: "#1a1210" },
  // Garrett Morgan 1916: Black inventor, dark skin, moustache; striped pyjamas
  // (O.stripes), same + canvas safety hood (O.hood), later dark suit + tie.
  gmMorganPj: { tunic: "#b9d2e8", skin: "#6b4026", hair: "#14100c", moustache: "#14100c", stripes: "#5a84b0" },
  gmMorganHood: { tunic: "#b9d2e8", skin: "#6b4026", hair: "#14100c", moustache: "#14100c", stripes: "#5a84b0", hood: true },
  gmMorganSuit: { tunic: "#2e2a33", skin: "#6b4026", hair: "#14100c", moustache: "#14100c", tie: "#7a2a2a" },
  gmFrank: { tunic: "#c8d8c0", skin: "#5e3822", hair: "#14100c", stripes: "#7a9a6a" },
  gmFrankHood: { tunic: "#c8d8c0", skin: "#5e3822", hair: "#14100c", stripes: "#7a9a6a", hood: true },
  gmWorker1: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#8a7a5c", moustache: "#3b2a20" },
  gmWorker2: { tunic: "#4a5a52", skin: "#f0d0b0", cap: "#3a4a42", apron: "#7a6a52" },
  gmWorker3: { tunic: "#7a4a3a", skin: "#d9a878", hair: "#2b211c", apron: "#8a7a5c" },
  gmWorker4: { tunic: "#5a4a5e", skin: "#ecd0b6", cap: "#4a3a4e", moustache: "#4a3520" },
  gmHood1: { tunic: "#6a5a44", skin: "#e8c8a0", hood: true },
  gmHood2: { tunic: "#4a5a52", skin: "#f0d0b0", hood: true },
  gmHood3: { tunic: "#7a4a3a", skin: "#d9a878", hood: true },
  gmPolice: { tunic: "#24304c", skin: "#f0d0b0", peaked: "#1e2a44", badge: true, moustache: "#3b2a20" },
  gmPolice2: { tunic: "#2e3a5a", skin: "#e8c8a0", peaked: "#24304c", badge: true },
  gmClerk: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#6a6a5a", glasses: true, tie: "#2e2e3a" },
  gmClerk2: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#3b2a20", tie: "#5a2a3a", moustache: "#3b2a20" },
  gmDriver: { tunic: "#5a4632", skin: "#e8c8a0", cap: "#4a3a2a", moustache: "#2b211c" },
  gmLady: { tunic: "#5a3a4a", dress: "#6a4a5a", skin: "#f8dcc0", hair: "#1a1210", cap: "#c8a8b8" },
  vvVesna: { tunic: "#18a8b8", dress: "#18a8b8", skin: "#f5c9a0", hair: "#3b2a20", cap: "#128a9a" },
  vvVesna85: { tunic: "#b8283a", dress: "#b8283a", skin: "#f5c9a0", hair: "#4a3520" },
  vvVesnaGown: { tunic: "#d8e4ea", dress: "#d8e4ea", skin: "#f5c9a0", hair: "#3b2a20" },
  vvBruno: { tunic: "#2e5a34", skin: "#e8c8a0", cap: "#24482a", moustache: "#4a3520" },
  vvPaul: { tunic: "#2a2a33", skin: "#f5c9a0", hair: "#2b211c", tie: "#7a2a3a" },
  vvPass1: { tunic: "#6a4a7a", dress: "#6a4a7a", skin: "#ecd0b6", hair: "#1a1210" },
  vvPass2: { tunic: "#3a4a6a", skin: "#c99067", hair: "#1a1210", tie: "#8a2a2a" },
  vvPass3: { tunic: "#8a6a2a", dress: "#8a6a2a", skin: "#f8dcc0", hair: "#c8a858" },
  vvDoctor: { tunic: "#f2f2ee", skin: "#e8c8a0", hair: "#6a6a5a", glasses: true, tie: "#2e4a6a" },
  vvPhysio: { tunic: "#2e7a8a", skin: "#96603a", hair: "#1a1210" },
  vvCrowd1: { tunic: "#c85a2a", dress: "#c85a2a", skin: "#f8dcc0", hair: "#4a2e1c" },
  vvCrowd2: { tunic: "#2e7a4a", skin: "#e8b890", hair: "#2b211c", cap: "#24384e" },
  vvCrowd3: { tunic: "#4a4a8a", dress: "#4a4a8a", skin: "#d9a878", hair: "#1a1210" },
  dmMawson: { tunic: "#2e5a4a", skin: "#e8c8a0", cap: "#4a3a28", beard: "#3b2a20" },
  dmMawsonBare: { tunic: "#2e5a4a", skin: "#e8c8a0", hair: "#3b2a20", beard: "#3b2a20" },
  dmNinnis: { tunic: "#24384e", skin: "#f5c9a0", cap: "#1e2e42", moustache: "#2b211c" },
  dmMertz: { tunic: "#8a3a2a", skin: "#f0d0b0", cap: "#6a2e20", beard: "#8a6a3a" },
  dmHut1: { tunic: "#5a4a3a", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20" },
  dmHut2: { tunic: "#3f5a6a", skin: "#e8c8a0", cap: "#2e4452", beard: "#4a3520" },
  dmHut3: { tunic: "#6a3a3a", skin: "#ecd0b6", hair: "#1a1210", glasses: true },
  dmHut4: { tunic: "#4a5a3a", skin: "#d9a878", hair: "#6a6a5a", moustache: "#6a6a5a" },
  dmHut5: { tunic: "#7a5a2a", skin: "#f0d0b0", cap: "#5c4420" },
  dmHut6: { tunic: "#3a3a5a", skin: "#c99067", hair: "#241a12", beard: "#241a12" },
  ksKate: { tunic: "#2e5a7a", dress: "#2e5a7a", skin: "#f5c9a0", hair: "#4a2c18", apron: "#e8e0d0" },
  ksMother: { tunic: "#5a4a5a", dress: "#5a4a5a", skin: "#ecd0b6", hair: "#8a8a8a", apron: "#d8c9a6" },
  ksCrew1: { tunic: "#24384e", skin: "#e8c8a0", cap: "#1e2e42", beard: "#3b2a20" },
  ksCrew2: { tunic: "#6a4a2e", skin: "#f0d0b0", cap: "#4a3420", moustache: "#2b211c" },
  ksMaster: { tunic: "#2a2a33", skin: "#f5c9a0", cap: "#1e1e26", moustache: "#6a6a5a", glasses: true },
  ksRes1: { tunic: "#7a3a2a", skin: "#e8c8a0", cap: "#5a2c20", beard: "#4a3520" },
  ksRes2: { tunic: "#3f5a3a", skin: "#d9a878", hair: "#1a1210" },
  ksRes3: { tunic: "#4a4a6a", skin: "#f0d0b0", cap: "#34344a", moustache: "#3b2a20" },
  csChing: { tunic: "#b8282b", dress: "#b8282b", skin: "#f0c8a0", hair: "#16100e", apron: "#d9a845" },
  csChingOld: { tunic: "#5a2e5a", dress: "#5a2e5a", skin: "#ecd0b6", hair: "#c8c8c8", apron: "#d9a845" },
  csCap1: { tunic: "#24384e", skin: "#e8c8a0", cap: "#1a1a1a", beard: "#2b211c" },
  csCap2: { tunic: "#2e6a4a", skin: "#d9a878", hair: "#16100e", moustache: "#16100e" },
  csCap3: { tunic: "#7a4a2a", skin: "#f0c8a0", cap: "#b8282b", beard: "#3b2a20" },
  csCap4: { tunic: "#4a3a6a", skin: "#e0b890", hair: "#2b211c", moustache: "#2b211c" },
  csClerk: { tunic: "#3e5a6a", skin: "#f5d0a8", hair: "#16100e", glasses: true },
  csOfficial: { tunic: "#2456a8", skin: "#ecd0b6", cap: "#16100e", moustache: "#4a4a4a" },
  csPirate1: { tunic: "#6a3a2a", skin: "#d9a878", cap: "#b8282b", beard: "#16100e" },
  csPirate2: { tunic: "#2e5a5a", skin: "#e8c8a0", hair: "#16100e", moustache: "#16100e" },
  csGambler1: { tunic: "#8a6a2a", skin: "#e8c8a0", cap: "#3a2c1c", beard: "#3b2a20" },
  csGambler2: { tunic: "#3a6a3a", skin: "#d9a878", hair: "#16100e" },
  hlHedy: { tunic: "#14665a", dress: "#14665a", skin: "#f5d0b0", hair: "#16100e", apron: "#d9a845" },
  hlNavy: { tunic: "#1e324e", skin: "#f0c8a0", cap: "#f6f2e6", moustache: "#4a4a4a" },
  hlGeorge: { tunic: "#4a3428", skin: "#f5c9a0", hair: "#2b211c", glasses: true, moustache: "#2b211c" },
  hlCrew: { tunic: "#5a4a3a", skin: "#e8c8a0", cap: "#2a2622" },
  hlEnemy: { tunic: "#2c3138", skin: "#d9a878", cap: "#16181c", beard: "#16100e" },
  hlTech: { tunic: "#2456a8", skin: "#c88a5a", cap: "#b8282b", hair: "#16100e" },
  hlVisitor1: { tunic: "#7a2e4a", dress: "#7a2e4a", skin: "#8a5a3a", hair: "#16100e" },
  hlVisitor2: { tunic: "#2e6a4a", skin: "#f0d0b0", hair: "#6b3b1e", glasses: true },
  hlClerk: { tunic: "#6a5a3a", skin: "#ecd0b6", hair: "#4a4a4a", glasses: true },
  jhJohn: { tunic: "#5a4030", skin: "#f0c8a0", hair: "#3a2a1c", apron: "#8a7358" },
  jhJohnOld: { tunic: "#3a3a44", skin: "#e8c0a0", hair: "#c8c8c8", beard: "#c8c8c8", glasses: true },
  jhWilliam: { tunic: "#24384e", skin: "#f5d0b0", hair: "#2b211c" },
  jhOfficial1: { tunic: "#6a1e2a", skin: "#ecd0b6", hair: "#d8d8d8", moustache: "#8a8a8a" },
  jhOfficial2: { tunic: "#2e3a5a", skin: "#e0b890", hair: "#16100e", glasses: true },
  jhSailor: { tunic: "#8a8a7a", skin: "#d9a878", cap: "#24384e", beard: "#2b211c" },
  jhMP: { tunic: "#1e1e28", skin: "#f0d0b0", hair: "#e8e8e8" },
  jhClerk: { tunic: "#4a5a3a", skin: "#ecd0b6", hair: "#4a4a4a", glasses: true },
  bcBessie: { tunic: "#6a1e2a", dress: "#6a1e2a", skin: "#8a5a3a", hair: "#16100e" },
  bcBessieFly: { tunic: "#5a3a24", skin: "#8a5a3a", cap: "#4a2e1c", apron: "#d8c9a6" },
  bcAbbott: { tunic: "#1e1e28", skin: "#7a4a30", hair: "#16100e", moustache: "#16100e", tie: "#b8282b" },
  bcWills: { tunic: "#4a5a6a", skin: "#f0c8a0", cap: "#2a2622", apron: "#8a7358" },
  bcOfficial: { tunic: "#3a3a44", skin: "#f0d0b0", hair: "#4a4a4a", moustache: "#4a4a4a" },
  bcInstructor: { tunic: "#24384e", skin: "#f5d0b0", cap: "#24384e", moustache: "#3b2a20" },
  ygGagarin: { tunic: "#e86a1e", skin: "#f5c9a0", hair: "#6b4a2a", apron: "#f2efe6" },
  ygGagarinHelm: { tunic: "#e86a1e", skin: "#f5c9a0", cap: "#f2efe6", apron: "#f2efe6" },
  ygEngineer: { tunic: "#3a4a5a", skin: "#f0c8a0", cap: "#24384e", glasses: true },
  ygEngineer2: { tunic: "#5a6a4a", skin: "#ecd0b6", hair: "#3b2a20", moustache: "#3b2a20" },
  ygFarmWoman: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#f0c8a0", hair: "#8a8a8a", apron: "#e8e0d0" },
  ygDaughter: { tunic: "#3a6a8a", dress: "#3a6a8a", skin: "#f8dcc0", hair: "#6b4a2a" },
  ygOfficial: { tunic: "#1e1e28", skin: "#f0d0b0", hair: "#4a4a4a", tie: "#b8282b" },
  ygOfficial2: { tunic: "#2e3a4a", skin: "#ecd0b6", hair: "#16100e", glasses: true },
  lbBoy: { tunic: "#7a4a2a", skin: "#f5c9a0", hair: "#2b1a10" },
  lbFather: { tunic: "#4a3a28", skin: "#e8b890", hair: "#3b2a20", moustache: "#3b2a20", apron: "#8a5a34" },
  lbLouis: { tunic: "#24384e", skin: "#f5c9a0", hair: "#2b1a10" },
  lbLouis2: { tunic: "#5a2e3a", skin: "#f5c9a0", hair: "#2b1a10", tie: "#d9a845" },
  lbSoldier: { tunic: "#1e3a5a", skin: "#e8b890", cap: "#16283e", moustache: "#2b211c", tie: "#b8282b" },
  lbTeacher: { tunic: "#1e1e28", skin: "#ecd0b6", hair: "#8a8a8a", glasses: true, tie: "#6a1e2a" },
  lbChild1: { tunic: "#2e5a3a", skin: "#f8dcc0", hair: "#6b4a2a" },
  lbChild2: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#e8b890", hair: "#16100e", apron: "#e8e0d0" },
  lbChild3: { tunic: "#3a6a8a", skin: "#8a5a3a", hair: "#16100e" },
  mcMarie: { tunic: "#2e2a3a", dress: "#2e2a3a", skin: "#f5c9a0", hair: "#4a3220", bun: "#4a3220", apron: "#e8e0d0" },
  mcMarieOld: { tunic: "#3a3a44", dress: "#3a3a44", skin: "#ecd0b6", hair: "#b8b8b8", bun: "#b8b8b8", apron: "#e8e0d0" },
  mcPierre: { tunic: "#24384e", skin: "#e8b890", hair: "#3b2a20", beard: "#3b2a20", moustache: "#3b2a20", tie: "#6a1e2a" },
  mcResearcher: { tunic: "#f2f2ee", skin: "#c99067", hair: "#1e1714", cap: "#f2f2ee", glasses: true, apron: "#dfe8ea" },
  ntTesla: { tunic: "#1e2436", skin: "#f0c8a0", hair: "#16100e", moustache: "#16100e", tie: "#7a1e2e" },
  ntTeslaOld: { tunic: "#3a3a42", skin: "#ecd0b6", hair: "#c8c8c8", moustache: "#c8c8c8", tie: "#4a2e3a" },
  ntWestinghouse: { tunic: "#4a3428", skin: "#e8b890", hair: "#6a5a4a", beard: "#6a5a4a", moustache: "#6a5a4a", tie: "#d9a845", stout: true },
  ntEdison: { tunic: "#2e3a2e", skin: "#f5c9a0", hair: "#8a8a8a", tie: "#24384e" },
  ntMorgan: { tunic: "#14141c", skin: "#f0d0b0", hair: "#d8d8d8", moustache: "#d8d8d8", tie: "#b8282b", stout: true },
  ntWorker: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#8a7358", moustache: "#3b2a20" },
  ntWorker2: { tunic: "#3f5a6a", skin: "#c99067", cap: "#24384e", apron: "#d8c9a6" },
  atTuring: { tunic: "#5a4a3a", skin: "#f0c8a0", hair: "#2b2118", tie: "#7a1e2e" },
  atTuringSad: { tunic: "#4a4238", skin: "#ecd0b6", hair: "#3b2f24", tie: "#4a2e3a" },
  atOfficial: { tunic: "#24384e", skin: "#e8b890", hair: "#6a5a4a", tie: "#b8282b", stout: true },
  atWoman: { tunic: "#3f5a4a", dress: "#3f5a4a", skin: "#f8dcc0", hair: "#4a3220", bun: "#4a3220", glasses: true },
  atOfficer: { tunic: "#2e4a3a", skin: "#c99067", cap: "#24382a", moustache: "#2b211c", tie: "#d9a845" },
  atJudge: { tunic: "#14141c", skin: "#f0d0b0", hair: "#e8e8e8", glasses: true, tie: "#f2f2ee", stout: true },
  atDoctor: { tunic: "#f2f2ee", skin: "#8a5a3a", hair: "#1e1714", glasses: true, apron: "#dfe8ea", tie: "#24384e" },
  atClerk: { tunic: "#6a5a44", skin: "#e8c8a0", hair: "#16100e", glasses: true, tie: "#14665a" },
  alAda: { tunic: "#6a1e3a", dress: "#6a1e3a", skin: "#f8dcc0", hair: "#2b1a10", bun: "#2b1a10" },
  alAdaTeal: { tunic: "#14555a", dress: "#14555a", skin: "#f8dcc0", hair: "#2b1a10", bun: "#2b1a10" },
  alBabbage: { tunic: "#2a2a34", skin: "#ecd0b6", hair: "#8a8a8a", beard: "#8a8a8a", moustache: "#8a8a8a", tie: "#d9a845", stout: true },
  alClerk: { tunic: "#5a4a34", skin: "#e8c8a0", hair: "#16100e", glasses: true, tie: "#6a1e3a" },
  alWoman: { tunic: "#3f5a4a", dress: "#3f5a4a", skin: "#c99067", hair: "#16100e", bun: "#16100e" },
  alArchivist: { tunic: "#24384e", dress: "#24384e", skin: "#f5c9a0", hair: "#6b3b1e", bun: "#6b3b1e", glasses: true },
  afFleming: { tunic: "#f2f2ee", skin: "#f0c8a0", hair: "#4a4a4a", moustache: "#4a4a4a", apron: "#dfe8ea", tie: "#24384e" },
  afFlemingOld: { tunic: "#1e2436", skin: "#ecd0b6", hair: "#c8c8c8", moustache: "#c8c8c8", tie: "#7a1e2e" },
  afFlorey: { tunic: "#f2f2ee", skin: "#f5d0b0", hair: "#2b211c", apron: "#d8e4d8", tie: "#14665a" },
  afChain: { tunic: "#e8e8e2", skin: "#e8c8a0", hair: "#16100e", glasses: true, apron: "#e2e8f0", tie: "#6a1e3a" },
  afAssistant: { tunic: "#2e6a6a", dress: "#2e6a6a", skin: "#8a5a3a", hair: "#16100e", bun: "#16100e", apron: "#f2f2ee" },
  afClerk: { tunic: "#5a4a34", skin: "#e8c8a0", hair: "#16100e", glasses: true, tie: "#14665a" },
  mcArchivist: { tunic: "#5a2e3a", dress: "#5a2e3a", skin: "#f8dcc0", hair: "#6b3b1e", bun: "#6b3b1e", glasses: true },
};

/** galea: iron bowl, brass brow band, cheek guards, transverse red crest */
const galea = (p, H, cx, hc, light, thick, ow, old, u) => {
  const crest = old ? "#8d4b3f" : "#d2372f", bowl = old ? "#8f8a7e" : STEEL;
  // crest (behind the bowl top)
  const cy0 = hc - H.b * 0.98;
  const cr = ellPts(cx, cy0, 0.66 * 2 * H.a, 0.42 * 2 * H.b, 180, 360, 0, 40);
  cr.push([cx + 0.66 * 2 * H.a * 0.98, cy0 + 4 * u], [cx - 0.66 * 2 * H.a * 0.98, cy0 + 4 * u]);
  const crP = [...ellPts(cx, cy0 + 2 * u, 0.62 * 2 * H.a, 0.36 * 2 * H.b, 180, 360, 0, 40)];
  p.shadedFill(crP, crest, mul(crest, [0.7, 0.62, 0.7]), light, 0.62 * 2 * H.a, 0.3);
  p.clip(crP, () => { for (let i = -9; i <= 9; i++) p.stroke([[cx + i * 7.4 * u, cy0], [cx + i * 9.4 * u, cy0 - 0.62 * H.b * Math.cos(i / 11)]], 1.4 * u, mul(crest, [0.62, 0.55, 0.62])); });
  if (old) p.clip(crP, () => { for (let i = 0; i < 6; i++) p.ell(cx + (i - 3) * 22 * u, cy0 - 18 * u - (i % 2) * 10 * u, 9 * u, 5 * u, "#6f6a5e", 0); });
  p.inkRing(crP, ow * 0.85, thick);
  p.poly(rrect(cx - 10 * u, cy0 - 6 * u, cx + 10 * u, cy0 + 6 * u, 3 * u), BRASS, 2 * u);
  // bowl: upper head cap
  const bandY = hc - H.b * 0.42;
  const bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  p.shadedFill(bp, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => {
    p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 4 * u, "#ffffff55");
    if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (3 + (i % 3) * 2) * u, (2 + (i % 2)) * u, "#8a4b22", 0);
  });
  p.inkRing(bp, ow * 0.9, thick);
  p.band([[cx - H.a * 1.04, bandY], [cx + H.a * 1.04, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
  for (const s of [-1, 1]) p.dot(cx + s * 0.55 * H.a, bandY, 2.2 * u, "#fff3c4");
};
const cheeks = (p, H, cx, hc, light, ow, old, u) => {
  const bowl = old ? "#8f8a7e" : STEEL;
  for (const s of [-1, 1]) {
    const x0 = cx + s * 0.78 * H.a, x1 = cx + s * 1.07 * H.a, y0 = hc - H.b * 0.42, y1 = hc + H.b * 0.48;
    const pts = [[x0, y0], [x1, y0], [x1 - s * 0.04 * H.a, y1 - 0.1 * H.b], [x0 + s * 0.06 * H.a, y1], [x0 - s * 0.05 * H.a, (y0 + y1) / 2]];
    p.shadedFill(pts, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, 0.2 * H.a, 0.3);
    p.poly(pts, null, ow * 0.8);
    p.dot((x0 + x1) / 2, (y0 + y1) / 2 - 0.05 * H.b, 2.2 * u, BRASS);
  }
};
const cobweb = (p, cx, cy, r, u) => {
  const g = p.g; g.save(); g.globalAlpha = 0.8;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); p.stroke([[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], 1.1 * u, "#f2f2f2"); }
  for (let k = 1; k <= 4; k++) { const rr = r * k / 4.3, pts = []; for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } p.stroke(pts, 1 * u, "#f2f2f2"); }
  g.restore();
};

/** front-facing Roman-era character. opts: expr, blink, look, facing, seed, L/R arm poses, tilt, headTilt, bob, nohelmet, light */
export const romanFront = (p, key, opts = {}) => {
  if (opts.profile) return profileFront(p, key, opts); // Galveston S2: Cline in profile at the window
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", blink = 0, look = 0, facing = 0, seed = 3, L = "hang", R = O.spear ? "spear" : "hang", tilt = 0, headTilt = 0,
    bob = 0, nohelmet = false, light = rad(-120), web = false, step = 0 } = opts;
  const lid = lidOf(blink), skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const torsoL = O.stout ? 1.12 : 1.08, legsL = 1.38, sole = 975;
  const torsoBot = sole - legsL * HH - bob * HH, chin = torsoBot - torsoL * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u, cx = 300;
  const legCol = mix(O.tunic, INK, 0.62), armCol = mix(O.tunic, INK, 0.5);
  const helmet = !!O.helmet && !nohelmet, old = O.helmet === "old";
  p.rot = null;
  // ---- cape behind everything ----
  if (O.cape) {
    const cp = [[cx - 0.48 * W, chin + 0.08 * HH], [cx + 0.48 * W, chin + 0.08 * HH], [cx + 0.62 * W, sole - 0.55 * HH], [cx + 0.2 * W, sole - 0.45 * HH], [cx - 0.2 * W, sole - 0.5 * HH], [cx - 0.62 * W, sole - 0.55 * HH]];
    p.gradFill(cp, O.cape, mul(O.cape, [0.6, 0.6, 0.7]), light); p.inkRing(cp, ow * 0.8, thick);
  }
  // ---- legs ----
  // Walk (bodyFront-style): knee bends forward as the foot lifts, foot drawn with an INK
  // outline + fill so it reads at small scale. opts.walk = true while walking, opts.step =
  // walk phase 0..1, opts.lift = leg lift in design units (default 55, a snow trudge).
  // NOTE: the old code used lift 30, no knee bend, no bob/sway — the walk read as a glide.
  const dress = !!O.dress;
  const walking = !!opts.walk;
  const lift = opts.lift ?? 55;
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0);
    const up = walking ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * lift : 0;
    const hx = cx + side * 16 * u, fx = cx + side * 22 * u, fy = sole - 4 * u - up;
    // knee bends forward as the foot lifts (control point moves with up)
    const kx = (hx + fx) / 2 + side * (2 * u + up * 0.16), ky = (hipY + fy) / 2 - up * 0.08;
    p.stroke(curve([hx, hipY], [kx, ky], [fx, fy]), 5.8 * u, legCol);
    const sandal = O.helmet ? LEATHER : "#5a3b2a";
    // foot: toe forward, INK outline first then fill (footStroke-style).
    // O.oneSandal (Juliane, fact 3): the right foot is bare — skin, no outline.
    const fA = [fx - side * 3 * u, fy], fB = [fx + side * 15 * u, fy + 0.5 * u];
    if (O.oneSandal && side > 0) { p.stroke([fA, fB], 7.5 * u, skin); }
    else { p.stroke([fA, fB], 7.5 * u + 3, INK); p.stroke([fA, fB], 7.5 * u, sandal); }
    if (O.helmet) for (let k = 1; k <= 3; k++) p.stroke([[fx - 4 * u, fy - k * 0.07 * HH], [fx + 4 * u, fy - k * 0.07 * HH - 2 * u]], 2 * u, LEATHER);
  }
  if (opts.scorch) { // strike 1 evidence (shot 3): a hole burned in the right boot + a burn strip up the right leg
    const scx = cx + 22 * u, scy = sole - 4 * u; // the right boot (side +1)
    p.ell(scx + 2 * u, scy - 2 * u, 9 * u, 5 * u, "#1a1410", 2 * u); // the hole in the boot
    const pts = [[scx, scy - 6 * u], [scx - 3 * u, scy - 40 * u], [scx + 4 * u, scy - 80 * u], [scx - 2 * u, scy - 120 * u], [cx + 16 * u, hipY + 6 * u]];
    p.stroke(pts, 4 * u, "#2a1e14"); // the half-inch burn strip up the leg
    p.stroke(pts, 1.6 * u, "#4a3420");
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06 * (O.stout ? 1.12 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: O.stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const arm = (side, pose) => {
    const s = S(side), X = (k) => tcx + side * (T.a * 1.1 + k * u);
    switch (pose) {
      case "spear": return { pts: [s, [X(6), s[1] + 0.42 * HH], [X(10), s[1] + 0.2 * HH]], front: false };
      case "point": return { pts: [s, [X(26), s[1] - 0.18 * HH], [X(58), s[1] - 0.38 * HH]], front: false, finger: true }; // FIX (Halifax fix round): arm raised diagonally up-right, readable as pointing
      case "up": return { pts: [s, [X(14), s[1] - 0.3 * HH], [X(22), s[1] - 0.75 * HH]], front: false };
      // FIX ROUND (Great Fire S5, 6 Dec 2026): the 'up' hand ended beside the
      // head as a stray dark line (the head, drawn after the arms, covers the
      // arm's end). 'upHand' sweeps the arm up and OUT clear of the head
      // silhouette and draws a VISIBLE open palm (hand: true) — a skin palm
      // with four fingers, so it reads as a raised hand giving the order.
      // (A hand cannot clear the head TOP inside the 600x1000 card — the head
      // top is at canvas y~7 — so the palm sits beside the upper head, well
      // separated from it, against the window glow.)
      case "upHand": return { pts: [s, [X(24), s[1] - 0.35 * HH], [X(38), s[1] - 0.6 * HH]], front: false, hand: true };
      case "wave": return { pts: [s, [X(16), s[1] - 0.2 * HH], [X(30 + 10 * Math.sin(opts.wv || 0)), s[1] - 0.62 * HH]], front: false };
      case "hip": return { pts: [s, [X(22), s[1] + 0.3 * HH], [tcx + side * T.a * 0.95, torsoBot - 0.3 * HH]], front: false };
      case "belly": return { pts: [s, [X(8), s[1] + 0.45 * HH], [tcx + side * 0.25 * T.a, torsoBot - 0.35 * HH]], front: true };
      case "temple": return { pts: [s, [X(26), s[1] + 0.05 * HH], [cx + side * (H.a + 16 * u), hc - 0.1 * HH]], front: false, swirl: true };
      case "lift": return { pts: [s, [X(20), s[1] - 0.25 * HH], [X(4), s[1] - 0.82 * HH]], front: false };
      case "shield": return { pts: [s, [X(4), s[1] + 0.4 * HH], [tcx + side * 0.6 * T.a, torsoBot - 0.1 * HH]], front: true };
      case "cross": return { pts: [s, [X(2), s[1] + 0.38 * HH], [tcx - side * 0.45 * T.a, s[1] + 0.32 * HH]], front: true };
      case "reach": { const lf = (opts.lift || 0) * 0.62 * HH; return { pts: [s, [X(42), s[1] - 0.12 * HH - lf * 0.6], [X(82), s[1] - 0.5 * HH - lf]], front: false }; }
      // FIX ROUND (Galveston S3): 'write' — the hand rests DOWN on the desk,
      // pen on the paper. The old 'reach' hand sat at head height (lift 0.2
      // puts it near the chin) and read as a stray line. The desk top is at
      // canvas y ~433 (world 2.71, card base 1.5) and the shoulder at ~456,
      // so the hand sits slightly ABOVE the shoulder — a short forward reach.
      case "write": return { pts: [s, [X(26), s[1] - 0.14 * HH], [X(36), s[1] - 0.22 * HH]], front: true, pen: true }; // ROUND 2: hand 0.22*HH above the shoulder — ~7 cm above the desk top, clearly visible over the desk's far edge (0.10 put it flush with the desk and invisible)
      case "cheek": return { pts: [s, [X(16), s[1] + 0.05 * HH], [cx + side * (H.a + 2 * u), hc + 0.25 * H.b]], front: false };
      case "salute": return { pts: [s, [X(20), s[1] + 0.16 * HH], [cx + side * H.a * 0.88, hc - 0.62 * H.b]], front: true };
      case "thumb": return { pts: [s, [X(20), s[1] + 0.12 * HH], [X(44), s[1] - 0.12 * HH]], front: false, thumb: true };
      // walk arm swing: hand swings forward/back with opts.sw (-1..1), opposite arms swing opposite
      // (arm() is called per side, so multiply by side: left and right swing against each other)
      case "swing": { const sw = (opts.sw || 0) * side; return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3) + sw * 22 * u, chin + 1.04 * HH - Math.abs(sw) * 8 * u]], front: false }; }
      default: return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3), chin + 1.04 * HH]], front: false };
    }
  };
  const arms = [arm(-1, L), arm(1, R)];
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2];
    if (a.hand) { // an open palm: skin ellipse + four fanned fingers + a thumb.
      // Sized generously (a real hand is ~80 design units tall) so it reads
      // at the 4 m close-up distance instead of a dot.
      p.ell(hx, hy, 18 * u, 22 * u, skin, 2.5 * u);
      for (let i = -1.5; i <= 1.5; i++) {
        p.stroke([[hx + i * 7 * u, hy - 16 * u], [hx + i * 10 * u, hy - 42 * u]], 4 * u, skin);
      }
      p.stroke([[hx - 16 * u, hy - 4 * u], [hx - 30 * u, hy - 20 * u]], 3.6 * u, skin);
      return;
    }
    if (a.pen) { // a hand gripping a pen, resting on the desk (Galveston S3)
      p.ell(hx, hy, 11 * u, 9 * u, skin, 2 * u); // the hand
      p.stroke([[hx + 2 * u, hy], [hx + 16 * u, hy + 14 * u]], 3 * u, INK); // the pen angled down to the paper
      p.dot(hx + 16 * u, hy + 14 * u, 2 * u, INK); // the nib on the paper
      return;
    }
    p.dot(hx, hy, 5.5 * u);
    if (a.finger) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy); p.stroke([[hx, hy], [hx + dx / l * 14 * u, hy + dy / l * 14 * u]], 2.6 * u); }
    if (a.thumb) p.stroke([[hx, hy], [hx + Math.sign(hx - cx) * 6 * u, hy - 12 * u]], 2.6 * u);
  };
  // spear behind
  if (O.spear && R === "spear") {
    const [hx, hy] = arms[1].pts[2], s0 = [hx + 2 * u, sole - 2 * u], s1 = [hx - 3 * u, 70];
    p.band([s0, s1], old ? "#6d5236" : "#8a5a34", 4.2 * u, 1.4 * u, "round");
    const tip = [[s1[0] - 7 * u, s1[1] + 6 * u], [s1[0], s1[1] - 34 * u], [s1[0] + 7 * u, s1[1] + 6 * u], [s1[0], s1[1] + 14 * u]];
    p.poly(tip, old ? "#8b7c6a" : "#c9cfd6", 2 * u);
    if (web) cobweb(p, s1[0] - 2 * u, s1[1] + 60 * u, 70 * u, u);
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso
  if (dress) {
    const D = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, O.dress, mul(O.dress, SH_CLOTH), light); p.inkRing(dp, ow, thick);
  }
  // skirt / pteruges below the torso
  if (!dress) {
    const sk = [[tcx - 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 1.0 * T.a, torsoBot + 0.3 * HH], [tcx - 1.0 * T.a, torsoBot + 0.3 * HH]];
    p.gradFill(sk, O.tunic, mul(O.tunic, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
    if (O.armor) for (let i = -3; i <= 3; i++) { const x = tcx + i * 0.27 * T.a, st = [[x - 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot + 0.22 * HH], [x - 9 * u, torsoBot + 0.22 * HH]]; p.poly(st, old ? "#5e4632" : LEATHER, 1.6 * u); }
  }
  p.gradFill(tp, O.tunic, mul(O.tunic, SH_CLOTH), light);
  p.clip(tp, () => {
    if (O.armor) {
      const top = chin - 0.1 * HH, bot = torsoBot - 0.25 * HH, n = 5;
      for (let i = 0; i < n; i++) {
        const y0 = top + (bot - top) * i / n, y1 = top + (bot - top) * (i + 1) / n;
        const c = old ? (i % 2 ? "#8d8679" : "#9a9384") : (i % 2 ? "#a7b0ba" : "#bcc4cc");
        p.poly([[tcx - 1.5 * T.a, y0], [tcx + 1.5 * T.a, y0 + 3 * u], [tcx + 1.5 * T.a, y1 + 3 * u], [tcx - 1.5 * T.a, y1]], c, 1.8 * u);
      }
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.2 * HH], [tcx + 1.4 * T.a, torsoBot - 0.2 * HH]], LEATHER, 0.08 * HH, 1.5 * u);
      for (let i = -2; i <= 2; i++) p.dot(tcx + i * 0.3 * T.a, torsoBot - 0.2 * HH, 2.4 * u, BRASS);
      if (old) for (let i = 0; i < 5; i++) p.ell(tcx + Math.sin(i * 1.7) * 0.7 * T.a, top + (bot - top) * ((i * 0.31) % 1), 6 * u, 3 * u, "#8a4b22", 0);
    } else {
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.24 * HH], [tcx + 1.4 * T.a, torsoBot - 0.24 * HH]], O.apron ? "#5a3b2a" : "#e2c27a", 0.05 * HH, 1.2 * u);
      if (O.toga) p.band([[tcx - 1.0 * T.a, chin - 0.1 * HH], [tcx + 1.1 * T.a, torsoBot - 0.1 * HH]], O.toga, 0.16 * HH, 1.6 * u);
      if (O.apron) p.poly([[tcx - 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.6 * T.a, torsoBot + 0.2 * HH], [tcx - 0.6 * T.a, torsoBot + 0.2 * HH]], O.apron, 1.6 * u);
      if (O.stripes) for (let i = -3; i <= 3; i++) p.band([[tcx + i * 0.34 * T.a, chin - 0.12 * HH], [tcx + i * 0.4 * T.a, torsoBot + 0.28 * HH]], O.stripes, 0.055 * HH, 0); // pyjama stripes
      p.stroke([[tcx - 0.2 * T.a, chin + 0.02 * HH], [tcx, chin + 0.16 * HH], [tcx + 0.2 * T.a, chin + 0.02 * HH]], 2 * u);
    }
  });
  p.inkRing(tp, ow, thick);
  if (O.tie) { // a necktie down the shirt front (Spencer / the colleague: shirt and tie)
    p.poly([[tcx - 6 * u, chin + 0.06 * HH], [tcx + 6 * u, chin + 0.06 * HH], [tcx + 7 * u, chin + 0.42 * HH], [tcx, chin + 0.58 * HH], [tcx - 7 * u, chin + 0.42 * HH]], O.tie, 1.6 * u);
  }
  if (O.badge) { // ranger badge: a small gold shield on the left chest (Roy Sullivan)
    const bx = tcx - 0.42 * T.a, by = chin + 0.32 * HH;
    p.poly([[bx, by - 8 * u], [bx + 8 * u, by - 4 * u], [bx + 6 * u, by + 8 * u], [bx, by + 12 * u], [bx - 6 * u, by + 8 * u], [bx - 8 * u, by - 4 * u]], "#d9a845", 1.6 * u);
    p.dot(bx, by, 2.2 * u, "#fff3c4");
  }
  if (O.armor) for (const s of [-1, 1]) { // shoulder plates
    const sp = ellPts(tcx + s * 0.72 * T.a, chin + 0.1 * HH, 0.42 * T.a, 0.13 * HH, 180, 360, s * 8, 20);
    p.poly(sp, old ? "#9a9384" : "#c5ccd3", 1.8 * u);
  }
  if (O.moss) {/* reserved */}
  if (O.loaves) { // a stack of four loaves held at the belly (arms in 'belly' pose grip the sides)
    for (let i = 0; i < 4; i++) {
      const ly = torsoBot - 0.12 * HH - i * 0.13 * HH, lx = tcx + (i % 2 ? 3 : -3) * u;
      p.ell(lx, ly, 0.52 * T.a, 0.075 * HH, i % 2 ? "#c98a4a" : "#b87a3e", 2 * u);
      p.stroke([[lx - 0.3 * T.a, ly - 0.02 * HH], [lx + 0.3 * T.a, ly - 0.02 * HH]], 1.4 * u, "#8a5a28");
    }
  }
  for (const a of arms) if (a.front) drawArm(a);
  if (O.bundle) { // a tied cloth bundle held at the belly (arms in 'belly' pose grip its sides)
    const by = torsoBot - 0.32 * HH, bw = 0.52 * T.a, bh = 0.14 * HH;
    p.ell(tcx, by, bw, bh, "#c9a24a", 2 * u); // the sack
    p.ell(tcx, by - bh * 0.75, bw * 0.45, bh * 0.55, "#b8923e", 2 * u); // the gathered knot on top
    p.stroke([[tcx - bw * 0.3, by - bh * 0.4], [tcx + bw * 0.3, by - bh * 0.4]], 1.6 * u, "#8a6a28");
    p.stroke([[tcx - bw * 0.55, by], [tcx + bw * 0.55, by]], 1.4 * u, "#a8823a");
  }
  if (opts.basket || O.basket) { // a wicker picnic basket held at the belly (arms in 'belly' pose grip its sides)
    const by = torsoBot - 0.32 * HH, bw = 0.56 * T.a, bh = 0.17 * HH;
    p.poly(rrect(tcx - bw, by - bh, tcx + bw, by + bh, 6 * u), "#a8763a", 2 * u); // wicker body
    p.stroke([[tcx - bw, by - bh * 0.3], [tcx + bw, by - bh * 0.3]], 1.4 * u, "#7a5222"); // weave lines
    p.stroke([[tcx - bw, by + bh * 0.35], [tcx + bw, by + bh * 0.35]], 1.4 * u, "#7a5222");
    p.stroke(ellPts(tcx, by - bh * 0.9, bw * 0.7, bh * 0.9, 180, 360, 0, 16), 2 * u, "#7a5222"); // the handle arc
    p.poly(rrect(tcx - bw * 0.9, by - bh - 4 * u, tcx + bw * 0.9, by - bh + 2 * u, 3 * u), "#c9a24a", 1.5 * u); // the cloth lid on top
  }
  if (opts.drink && R === "lift") { // a small glass in the raised right hand ("a drink" — no liquor named)
    const gx = tcx + T.a * 1.1 + 4 * u, gy = chin + 0.12 * HH - 0.82 * HH;
    p.poly(rrect(gx - 7 * u, gy - 12 * u, gx + 7 * u, gy + 10 * u, 3 * u), "#d8a848", 2 * u);
    p.poly(rrect(gx - 7 * u, gy - 12 * u, gx + 7 * u, gy - 4 * u, 3 * u), "#f2d8a0", 0);
  }
  if (opts.goo) { // the melted candy bar sagging from his pocket + brown goo drips (Percy Spencer)
    const gk = opts.goo, px = tcx + 0.55 * T.a, py = torsoBot - 0.05 * HH;
    p.poly(rrect(px - 14 * u, py - 6 * u, px + 14 * u, py + 8 * u, 3 * u), mix(O.tunic, INK, 0.25), 1.6 * u); // the pocket flap
    const bar = [[px - 12 * u, py + 2 * u], [px + 12 * u, py + 6 * u], [px + 10 * u, py + 26 * u], [px - 10 * u, py + 22 * u]];
    p.poly(bar, "#6a3a1a", 2 * u); // the soft sagging bar, half out of the pocket
    p.stroke([[px - 8 * u, py + 12 * u], [px + 8 * u, py + 14 * u]], 1.6 * u, "#8a5a28");
    for (let i = 0; i < 3; i++) { // goo drips running down from the bar, length grows with goo
      const dx = px + (i - 1) * 8 * u, dl = (10 + i * 6) * u * gk;
      p.stroke([[dx, py + 26 * u], [dx, py + 26 * u + dl]], 3 * u, "#5a2e14");
      p.dot(dx, py + 28 * u + dl, 3.5 * u, "#5a2e14");
    }
    if (opts.gooDrop > 0) { // a drop detaching and falling from the pocket
      const dy = py + (30 + opts.gooDrop * 90) * u;
      p.ell(px + 4 * u, dy, 5 * u, 7 * u, "#5a2e14", 1.5 * u);
    }
  }
  // (the $2 bill is drawn after the head, so it sits on top of the head's edge)
  // shield in front, held by the left hand
  if (O.shield && L === "shield") {
    const sx = tcx - 0.55 * T.a, sy = torsoBot + 0.05 * HH, sw = 0.36 * W, sh = 0.78 * HH;
    const sp = rrect(sx - sw, sy - sh, sx + sw, sy + sh, 8 * u);
    p.gradFill(sp, "#c0302c", "#7d1d22", light);
    p.clip(sp, () => {
      p.band([[sx - sw, sy], [sx + sw, sy]], BRASS, 6 * u, 1.2 * u);
      p.band([[sx, sy - sh], [sx, sy + sh]], BRASS, 6 * u, 1.2 * u);
      for (const s of [-1, 1]) { p.stroke([[sx + s * 12 * u, sy - 14 * u], [sx + s * 34 * u, sy - 46 * u], [sx + s * 22 * u, sy - 44 * u], [sx + s * 46 * u, sy - 74 * u]], 3.5 * u, BRASS); p.stroke([[sx + s * 12 * u, sy + 14 * u], [sx + s * 34 * u, sy + 46 * u], [sx + s * 22 * u, sy + 44 * u], [sx + s * 46 * u, sy + 74 * u]], 3.5 * u, BRASS); }
      p.stroke(ellPts(sx - sw * 0.5, sy - sh * 0.7, sw * 0.3, sh * 0.1, 200, 320, 0, 10), 3 * u, "#ffffff44");
    });
    p.ell(sx, sy, 13 * u, 13 * u, "#e6c068", 2.2 * u);
    p.inkRing(sp, ow, thick);
  }
  // ---- head ----
  const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]);
  const Ah = tilt + headTilt;
  p.rot = Ah ? [rad(Ah), cx, chin, cpx - cx, cpy - chin] : null;
  if (helmet) galea(p, H, cx, hc, light, thick, ow, old, u);
  const hp = blobPts(cx, hc, H);
  if (O.hair && !helmet) { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (helmet) {
    const bandY = hc - H.b * 0.42, bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
    p.shadedFill(bp, old ? "#8f8a7e" : STEEL, mul(old ? "#8f8a7e" : STEEL, [0.62, 0.64, 0.72]), light, H.a, 0.4);
    p.clip(bp, () => { p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 5 * u, "#ffffff66");
      if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
    p.poly(bp, null, ow * 0.9);
    p.band([[cx - H.a * 1.05, bandY], [cx + H.a * 1.05, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
    p.poly(rrect(cx - 4 * u, bandY - 0.55 * H.b, cx + 4 * u, bandY - 3 * u, 2 * u), old ? "#a88a4a" : BRASS, 1.5 * u);
    cheeks(p, H, cx, hc, light, ow, old, u);
  } else if (O.toque) { // tall white baker's toque: puffy crown with scalloped top + a band at the base
    const crown = hc - H.b, tw = 0.66 * H.a, th = 0.34 * HH;
    p.ell(cx, crown - th * 0.55, tw, th * 0.62, "#f2f2ee", ow * 0.9);
    p.ell(cx - tw * 0.55, crown - th * 0.85, tw * 0.5, th * 0.42, "#f8f8f4", ow * 0.8);
    p.ell(cx + tw * 0.55, crown - th * 0.85, tw * 0.5, th * 0.42, "#f8f8f4", ow * 0.8);
    p.ell(cx, crown - th * 1.05, tw * 0.45, th * 0.38, "#ffffff", ow * 0.8);
    p.poly(rrect(cx - tw * 0.98, crown - 0.06 * HH, cx + tw * 0.98, crown + 0.1 * HH, 4 * u), "#e8e8e2", 2 * u);
  } else if (O.slouch) { // Australian slouch hat: wide flat brim, domed crown, dark band,
    // one side pinned up (the right side folds up against the crown)
    const crown = hc - H.b;
    p.ell(cx, crown + 0.04 * HH, 1.45 * H.a, 0.13 * HH, O.slouch, ow * 0.9); // wide brim
    p.ell(cx, crown - 0.1 * HH, 0.68 * H.a, 0.3 * HH, O.slouch, ow * 0.9); // domed crown
    p.band([[cx - 0.6 * H.a, crown + 0.02 * HH], [cx + 0.6 * H.a, crown + 0.02 * HH]], "#4a3a28", 0.05 * HH, 1.5 * u); // hat band
    p.ell(cx + 0.82 * H.a, crown - 0.08 * HH, 0.22 * H.a, 0.12 * HH, mul(O.slouch, [0.78, 0.78, 0.78]), ow * 0.7); // pinned-up fold, right side
    p.dot(cx + 0.82 * H.a, crown - 0.08 * HH, 2.4 * u, "#e8c45a"); // pin badge
  } else if (O.peaked) { // officer's peaked cap: dark crown + band + black visor
    const crown = hc - H.b;
    p.ell(cx, crown - 0.08 * HH, 0.72 * H.a, 0.3 * HH, O.peaked, ow * 0.9); // crown
    p.band([[cx - 0.7 * H.a, crown + 0.06 * HH], [cx + 0.7 * H.a, crown + 0.06 * HH]], "#1a1a1a", 0.045 * HH, 1.5 * u); // cap band
    p.ell(cx, crown + 0.16 * HH, 0.78 * H.a, 0.055 * HH, "#1a1a1a", ow * 0.8); // visor
    p.dot(cx, crown - 0.05 * HH, 2.6 * u, "#e8c45a"); // cap badge
  } else if (O.rangerHat && !opts.nohat) { // ranger campaign hat (Roy Sullivan): wide FLAT brim, tall domed crown, dark band, chin strap
    const crown = hc - H.b;
    p.ell(cx, crown + 0.05 * HH, 1.5 * H.a, 0.12 * HH, O.rangerHat, ow * 0.9); // flat brim
    p.ell(cx, crown - 0.12 * HH, 0.62 * H.a, 0.32 * HH, O.rangerHat, ow * 0.9); // tall crown
    p.band([[cx - 0.58 * H.a, crown + 0.03 * HH], [cx + 0.58 * H.a, crown + 0.03 * HH]], "#3a2c1c", 0.05 * HH, 1.5 * u); // hat band
    p.stroke([[cx + 0.9 * H.a, crown + 0.08 * HH], [cx + 0.7 * H.a, hc + 0.3 * H.b]], 1.6 * u, "#3a2c1c"); // chin strap
  } else if (O.topHat) { // tall black top hat: flat brim, tall slightly tapered crown, band
    const crown = hc - H.b;
    p.ell(cx, crown + 0.05 * HH, 1.35 * H.a, 0.11 * HH, O.topHat, ow * 0.9);
    p.poly([[cx - 0.62 * H.a, crown + 0.04 * HH], [cx + 0.62 * H.a, crown + 0.04 * HH], [cx + 0.56 * H.a, crown - 0.52 * HH], [cx - 0.56 * H.a, crown - 0.52 * HH]], O.topHat, ow * 0.9);
    p.ell(cx, crown - 0.52 * HH, 0.56 * H.a, 0.07 * HH, mul(O.topHat, [1.5, 1.5, 1.6]), ow * 0.7);
    p.band([[cx - 0.6 * H.a, crown - 0.02 * HH], [cx + 0.6 * H.a, crown - 0.02 * HH]], "#7a2a2a", 0.055 * HH, 1.5 * u);
  } else if (O.cap) hatOn(p, { hat: "cap", cap: O.cap, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.helmet && nohelmet) { // bald old head with white side tufts
    for (const s of [-1, 1]) p.ell(cx + s * 0.9 * H.a, hc - 0.1 * H.b, 0.22 * H.a, 0.3 * H.b, "#f4f1ea", 3 * u);
  }
  if (O.flatTop) { // Frankenstein flat-top head: straight dark cap across the crown
    p.poly([[cx - 0.78 * H.a, hc - H.b * 0.55], [cx + 0.78 * H.a, hc - H.b * 0.55], [cx + 0.72 * H.a, hc - H.b * 1.0], [cx - 0.72 * H.a, hc - H.b * 1.0]], O.hair || "#1a1a1a", 2 * u);
  }
  if (O.bolts) { // Frankenstein neck bolts: brass studs at the neck sides
    for (const s of [-1, 1]) { p.ell(cx + s * 0.98 * H.a, chin + 0.05 * HH, 5 * u, 5 * u, "#c9a227", 2 * u); p.dot(cx + s * 0.98 * H.a, chin + 0.05 * HH, 2 * u, "#fff3c4"); }
  }
  if (O.wig) { // coroner's powdered wig: white mass over the crown + curled rolls down both sides
    const wigCol = "#f2ede0", wigDark = "#d8d0c0";
    p.ell(cx, hc - 0.75 * H.b, 0.95 * H.a, 0.5 * H.b, wigCol, ow * 0.8); // crown cap
    for (const s of [-1, 1]) { // side rolls: three stacked curls each side, down to the shoulders
      for (let k = 0; k < 3; k++) {
        p.ell(cx + s * 0.95 * H.a, hc - 0.25 * H.b + k * 0.42 * H.b, 0.32 * H.a, 0.3 * H.b, k % 2 ? wigDark : wigCol, ow * 0.7);
      }
    }
    p.ell(cx, hc - 0.9 * H.b, 0.5 * H.a, 0.22 * H.b, wigCol, ow * 0.7); // top puff
  }
  if (O.bun) { // grey hair bun on top of the head (Annie)
    p.ell(cx, hc - H.b * 1.02, 0.42 * H.a, 0.34 * H.b, O.hair || "#b8b0a4", ow * 0.8);
    p.stroke(ellPts(cx, hc - H.b * 1.02, 0.3 * H.a, 0.22 * H.b, 200, 340, 0, 14), 1.6 * u, "#8a8478");
  }
  if (O.crown) { // a gold crown (King Charles II): a band across the crown + three
    // points with jewel dots, sitting on the long dark hair
    const cy = hc - H.b * 0.92;
    p.poly([[cx - 0.72 * H.a, cy + 0.22 * H.b], [cx + 0.72 * H.a, cy + 0.22 * H.b], [cx + 0.72 * H.a, cy - 0.05 * H.b], [cx - 0.72 * H.a, cy - 0.05 * H.b]], "#d9a845", 2 * u); // the band
    for (const s of [-1, 0, 1]) { // three points
      p.poly([[cx + s * 0.5 * H.a - 0.16 * H.a, cy - 0.05 * H.b], [cx + s * 0.5 * H.a, cy - 0.42 * H.b], [cx + s * 0.5 * H.a + 0.16 * H.a, cy - 0.05 * H.b]], "#e8c45a", 2 * u);
      p.dot(cx + s * 0.5 * H.a, cy - 0.42 * H.b, 2.6 * u, "#c0302c"); // jewel on the tip
    }
    p.dot(cx, cy + 0.08 * H.b, 2.6 * u, "#c0302c"); // jewel on the band
    p.dot(cx - 0.4 * H.a, cy + 0.08 * H.b, 2.2 * u, "#2e4a7a");
    p.dot(cx + 0.4 * H.a, cy + 0.08 * H.b, 2.2 * u, "#2e4a7a");
  }
  if (O.beard) {
    const bd = blobPts(cx + 6 * u * facing, hc + 0.85 * H.b, { a: 0.62 * H.a, b: 0.75 * H.b, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, O.beard, mul(O.beard, [0.86, 0.86, 0.92]), light, 0.6 * H.a, 0.3);
    p.clip(bd, () => { for (let i = -3; i <= 3; i++) p.stroke([[cx + i * 9 * u, hc + 0.45 * H.b], [cx + i * 7 * u, hc + 1.35 * H.b]], 1.2 * u, "#c9c4bb"); });
    p.inkRing(bd, ow * 0.8, thick);
  }
  faceFront(p, cx, hc, W, expr, facing, look, lid, helmet, skin, O.beard ? O.beard : O.moustache, !!O.stout);
  if (O.glasses) { // round spectacles over the eyes (Percy Spencer)
    for (const s of [-1, 1]) p.stroke(ellPts(cx + s * 13 * u, hc, 11 * u, 11 * u, 0, 360, 0, 24), 2 * u, INK);
    p.stroke([[cx - 3 * u, hc - 4 * u], [cx + 3 * u, hc - 4 * u]], 2 * u, INK); // bridge
    p.stroke([[cx - 24 * u, hc - 1 * u], [cx - 0.95 * H.a, hc - 2 * u]], 2 * u, INK); // temples
    p.stroke([[cx + 24 * u, hc - 1 * u], [cx + 0.95 * H.a, hc - 2 * u]], 2 * u, INK);
  }
  if (O.blindfold) { // cloth blindfold over the eyes, knot tails at the side (Blondin)
    p.poly([[cx - 1.02 * H.a, hc - 0.28 * H.b], [cx + 1.02 * H.a, hc - 0.28 * H.b], [cx + 1.02 * H.a, hc + 0.3 * H.b], [cx - 1.02 * H.a, hc + 0.3 * H.b]], O.blindfold, ow * 0.8);
    p.stroke([[cx - 0.9 * H.a, hc + 0.02 * H.b], [cx + 0.9 * H.a, hc + 0.02 * H.b]], 2.5 * u, "rgba(255,255,255,.35)");
    p.ell(cx + 1.05 * H.a, hc, 9 * u, 8 * u, O.blindfold, 2 * u); // knot
    p.poly([[cx + 1.08 * H.a, hc + 4 * u], [cx + 1.3 * H.a, hc + 0.55 * H.b], [cx + 1.02 * H.a, hc + 0.6 * H.b]], O.blindfold, 1.6 * u); // tail
  }
  if (opts.bandage) { // white cloth wrap over crown + diagonal strip (no wound shown)
    const bp2 = ellPts(cx, hc - 0.28 * H.b, H.a * 1.02, H.b * 0.78, 180, 360, 0, 40);
    bp2.push([cx + H.a * 0.98, hc - 0.05 * H.b], [cx - H.a * 0.98, hc - 0.05 * H.b]);
    p.poly(bp2, "#f4efe2", ow * 0.9);
    p.stroke([[cx - 0.85 * H.a, hc - 0.55 * H.b], [cx + 0.85 * H.a, hc - 0.18 * H.b]], 5 * u, "#ddd2ba");
    p.stroke([[cx - 0.7 * H.a, hc - 0.85 * H.b], [cx + 0.7 * H.a, hc - 0.5 * H.b]], 4 * u, "#e6dcc4");
    p.ell(cx + 0.82 * H.a, hc - 0.35 * H.b, 10 * u, 8 * u, "#f4efe2", 2 * u); // knot
  }
  if (opts.swollenEye) { // Juliane, shot 4+: the left eye swollen shut (fact 3) — a
    // bruised purple lid drawn OVER the eye, plus a dark bruise under it.
    // Eyes sit at cx ± 13u (12u for shock); the 15u-wide lid covers either.
    const ex = cx - 13 * u, ey = hc;
    p.ell(ex, ey, 15 * u, 11 * u, "#7a4a6a", 2 * u); // the swollen lid, bruised purple
    p.ell(ex, ey + 2 * u, 10 * u, 6 * u, "#5a2a4a", 0);
    p.stroke([[ex - 12 * u, ey + 1 * u], [ex + 12 * u, ey + 1 * u]], 2.4 * u, "#3a1a2a"); // the shut lid line
    p.ell(ex - 4 * u, ey + 12 * u, 8 * u, 4 * u, "rgba(90,42,74,.5)", 0); // bruise under the eye
  }
  if (opts.yolk) { // the exploded egg: a flat yellow splat across the lower face (eyes stay visible)
    const k = opts.yolk, sy = hc + 0.5 * H.b;
    p.ell(cx, sy, 0.75 * H.a * (0.4 + 0.6 * k), 0.45 * H.b * (0.4 + 0.6 * k), "#f2c230", 2 * u);
    p.ell(cx - 0.5 * H.a, sy + 0.25 * H.b, 0.3 * H.a * k, 0.22 * H.b * k, "#e8b820", 0);
    p.ell(cx + 0.55 * H.a, sy + 0.2 * H.b, 0.28 * H.a * k, 0.2 * H.b * k, "#e8b820", 0);
    for (const s of [-1, 1]) p.stroke([[cx + s * 0.35 * H.a, sy + 0.35 * H.b], [cx + s * 0.35 * H.a, sy + (0.35 + 0.35 * k) * H.b]], 3 * u, "#e8b820"); // drips
  }
  if (O.soot) { // soot smudges on the cheeks + forehead (Betty, thrown and burned) — drawn over the face
    p.ell(cx - 0.45 * H.a, hc + 0.25 * H.b, 0.3 * H.a, 0.2 * H.b, "rgba(30,26,22,.55)", 0);
    p.ell(cx + 0.5 * H.a, hc + 0.15 * H.b, 0.26 * H.a, 0.18 * H.b, "rgba(30,26,22,.5)", 0);
    p.ell(cx - 0.1 * H.a, hc - 0.55 * H.b, 0.34 * H.a, 0.14 * H.b, "rgba(30,26,22,.4)", 0);
    p.ell(cx + 0.15 * H.a, hc + 0.55 * H.b, 0.2 * H.a, 0.12 * H.b, "rgba(30,26,22,.45)", 0);
  }
  if (O.tears) { // tear streaks under both eyes: the laughter is involuntary, not joy
    for (const s of [-1, 1]) {
      const tx = cx + s * 0.42 * H.a, ty = hc + 0.32 * H.b;
      p.ell(tx, ty, 4.5 * u, 8 * u, "#7ab8e8", 1.5 * u); // a tear bead under the eye
      p.stroke([[tx, ty + 0.15 * H.b], [tx + s * 2 * u, ty + 0.55 * H.b]], 2 * u, "#7ab8e8"); // the streak running down the cheek
    }
  }
  if (O.brows) for (const s of [-1, 1]) p.ell(cx + 7 * u * facing + s * 14 * u, hc - 20 * u, 11 * u, 5 * u, O.brows, 2 * u);
  if (O.beard) { // re-draw the mouth over the beard for open mouths
    if (expr === "shock" || expr === "snore") p.ell(cx + 8 * u * facing, hc + 22 * u, 6 * u, 7 * u, "#5a1e28", 2 * u);
  }
  if (opts.hairFire) { // hair on fire (shot 5): small tapered flame tongues on the crown, flickering with opts.firePh (0..1, quantized in the key). The old version drew 150*u-tall polygons — 0.9 m flames that read as a giant orange headdress (cast test f0390). These are ~0.25 m, tapered with quadratic curves.
    const ph = opts.firePh || 0, g = p.g;
    g.save();
    for (let i = -1; i <= 1; i++) {
      const h = (62 + 20 * Math.sin(ph * 6.28 + i * 2.1)) * u;
      const fx0 = cx + i * 13 * u, fy0 = hc - H.b * 1.02;
      g.fillStyle = i === 0 ? "#ff7a26" : "#ffb02e";
      g.beginPath(); g.moveTo(fx0 - 9 * u, fy0); g.quadraticCurveTo(fx0 - 11 * u, fy0 - h * 0.6, fx0, fy0 - h); g.quadraticCurveTo(fx0 + 11 * u, fy0 - h * 0.6, fx0 + 9 * u, fy0); g.closePath(); g.fill();
    }
    g.restore();
    p.ell(cx, hc - H.b * 0.9, 8 * u, 6 * u, "#ffe28a", 0); // bright core at the hairline
  }
  if (opts.smolder) { // smoldering hair (shots 9, 11, 12): grey smoke curls rising off the crown. The old version was invisible at shot distance (cast re-check f0860) — bigger and stronger, still faint.
    const ph = opts.firePh || 0;
    for (let i = 0; i < 3; i++) {
      const k = (ph + i / 3) % 1;
      p.ell(cx + Math.sin(ph * 4 + i * 2) * 12 * u, hc - H.b * (1.3 + k * 0.5), (9 + k * 7) * u, (7 + k * 5) * u, "rgba(205,205,210,.55)", 0); // pale grey so it reads against the dark pines (cast re-check f0860)
    }
  }
  if (O.hood) { // Garrett Morgan canvas safety hood: dome + face window + skirt + dangling air tube
    const g = p.g; g.save();
    g.beginPath();
    g.ellipse(cx, hc + 0.04 * HH, H.a * 1.22, H.b * 1.3, 0, 0, Math.PI * 2);
    g.ellipse(cx, hc + 0.02 * HH, H.a * 0.84, H.b * 0.92, 0, 0, Math.PI * 2);
    g.fillStyle = "#d8c9a6"; g.fill("evenodd");
    g.lineWidth = ow; g.strokeStyle = "#2b2118";
    g.beginPath(); g.ellipse(cx, hc + 0.04 * HH, H.a * 1.22, H.b * 1.3, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = ow * 0.7;
    g.beginPath(); g.ellipse(cx, hc + 0.02 * HH, H.a * 0.84, H.b * 0.92, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
    p.poly([[cx - H.a * 1.1, chin + 0.08 * HH], [cx + H.a * 1.1, chin + 0.08 * HH], [cx + H.a * 1.45, chin + 0.42 * HH], [cx - H.a * 1.45, chin + 0.42 * HH]], "#cbb894", ow * 0.8); // hood skirt over shoulders
    p.band([[cx + H.a * 1.05, hc + 0.35 * HH], [cx + H.a * 1.5, torsoBot + 0.15 * HH], [cx + H.a * 1.35, torsoBot + 0.72 * HH]], "#8a7a5c", 10 * u, 1.6 * u, "round"); // air tube dangling low
    p.ell(cx + H.a * 1.35, torsoBot + 0.76 * HH, 9 * u, 6 * u, "#3a3026", 1.6 * u); // tube mouth near the ground
    p.band([[cx - H.a * 0.9, hc - 0.55 * HH], [cx + H.a * 0.9, hc - 0.55 * HH]], "#a8926a", 5 * u, 1.2 * u); // canvas seam
  }
  p.rot = null;
  if (opts.notebook) { // an open field notebook in the right hand (shot 12: Dr Diller).
    // Same hand-point + tilt compensation as the bill above: the hand is
    // arms[1].pts[2] (the 'belly' pose), the book opens from it.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    p.poly([[hx - 26 * u, hy - 6 * u], [hx, hy - 12 * u], [hx, hy + 10 * u], [hx - 26 * u, hy + 14 * u]], "#f2ead8", 2 * u); // left page
    p.poly([[hx + 26 * u, hy - 6 * u], [hx, hy - 12 * u], [hx, hy + 10 * u], [hx + 26 * u, hy + 14 * u]], "#e8dfc8", 2 * u); // right page
    p.stroke([[hx - 20 * u, hy - 2 * u], [hx - 6 * u, hy - 4 * u]], 1.4 * u, "#8a8a7a"); // ruled lines
    p.stroke([[hx - 20 * u, hy + 4 * u], [hx - 6 * u, hy + 2 * u]], 1.4 * u, "#8a8a7a");
    p.stroke([[hx + 6 * u, hy - 4 * u], [hx + 20 * u, hy - 2 * u]], 1.4 * u, "#8a8a7a");
    p.stroke([[hx + 6 * u, hy + 2 * u], [hx + 20 * u, hy + 4 * u]], 1.4 * u, "#8a8a7a");
  }
  if (opts.bill) { // one tiny green bill in the right hand, held in front of the torso    // (the $2 bonus) — drawn after the head so it sits over the torso, NEVER on the
    // head: the old spot (chin - 0.88*HH, "clear of the crown") read as a hat on his
    // head. The hand is arms[1].pts[2] (the 'belly' pose); on "$2" it lifts a little.
    // The arms are drawn under the torso tilt rotation (around cx, hipY) but the bill
    // is drawn after p.rot is cleared, so rotate the hand point by the same tilt —
    // otherwise the bill drifts off the hand by up to ~50 px as the idle tilt varies.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const gx = hx, gy = hy - (opts.billUp || 0) * 0.22 * HH;
    const bw = 24 * u, bh = 14 * u, a = -0.35, cs = Math.cos(a), sn = Math.sin(a);
    const corners = [[-bw, -bh], [bw, -bh], [bw, bh], [-bw, bh]].map(([dx, dy]) => [gx + dx * cs - dy * sn, gy + dx * sn + dy * cs]);
    p.poly(corners, "#8ac06a", 2 * u);
    p.stroke([[gx - bw * 0.5, gy], [gx + bw * 0.5, gy]], 1.4 * u, "#3a6a2a");
    p.stroke([[gx - bw * 0.35, gy - bh * 0.6], [gx - bw * 0.35, gy + bh * 0.6]], 1.2 * u, "#e8e0c8"); // the paper band
  }
  if (opts.branch) { // a stout branch gripped in the right hand (shot 12: Roy drives the bear off).
    // Same hand-point + tilt compensation as the bill above: the branch base sits in
    // the hand, the tip angles up at opts.branchSwing degrees (canvas y is down, so
    // a negative angle points up). The swing animates branchSwing in the key.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const a = rad(opts.branchSwing ?? -35);
    const L1 = 170 * u;
    const ex = hx + Math.cos(a) * L1, ey = hy + Math.sin(a) * L1;
    p.stroke([[hx, hy], [ex, ey]], 11 * u, "#5b3d22"); // stout branch — the old 7*u read as a thin stick (cast test f0930)
    p.stroke([[hx + Math.cos(a) * L1 * 0.55, hy + Math.sin(a) * L1 * 0.55], [hx + Math.cos(a + 0.7) * L1 * 0.8, hy + Math.sin(a + 0.7) * L1 * 0.8]], 5 * u, "#5b3d22"); // a twig off the branch
    p.stroke([[hx + Math.cos(a) * L1 * 0.3, hy + Math.sin(a) * L1 * 0.3], [hx + Math.cos(a - 0.6) * L1 * 0.55, hy + Math.sin(a - 0.6) * L1 * 0.55]], 4 * u, "#5b3d22"); // a second twig
    p.ell(ex + 6 * u, ey - 4 * u, 14 * u, 10 * u, "#4d7a32", 1.5 * u); // leaves at the tip
    p.ell(ex - 4 * u, ey + 6 * u, 12 * u, 9 * u, "#5d8a3c", 1.5 * u);
    p.ell(ex + 2 * u, ey + 8 * u, 9 * u, 7 * u, "#4d7a32", 1.5 * u);
  }
  if (opts.revolver) { // Ed Pulaski's revolver in the right hand (shots 1, 5).
    // Same hand-point + tilt compensation as bill/branch: the hand is
    // arms[1].pts[2] (the 'point' pose raises it diagonally up-right).
    // Blued-steel revolver: grip in the fist, cylinder, barrel angled
    // up-forward at opts.revolverAim degrees (canvas y is down, so a
    // negative angle points up). Sized to read at shot distance.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const a = rad(opts.revolverAim ?? -32);
    const bx = hx + Math.cos(a) * 26 * u, by = hy + Math.sin(a) * 26 * u; // barrel tip
    p.stroke([[hx, hy], [bx, by]], 7 * u, "#2a2a2e"); // barrel
    p.ell(hx + Math.cos(a) * 12 * u, hy + Math.sin(a) * 12 * u, 8 * u, 8 * u, "#3a3a40", 2 * u); // cylinder
    p.stroke([[hx, hy], [hx - Math.cos(a) * 4 * u - Math.sin(a) * 16 * u, hy - Math.sin(a) * 4 * u + Math.cos(a) * 16 * u]], 8 * u, "#4a3428"); // grip down-back
    p.dot(bx, by, 2.5 * u, "#1c1c1e"); // muzzle
  }
  if (opts.tool) { // the pulaski tool in the right hand (shots 8, 9): axe on one
    // side, adze (grubbing hoe) on the other. Same hand-point + tilt
    // compensation as bill/branch. Handle runs from the hand up at
    // opts.toolAim degrees; the head sits at the top end.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const a = rad(opts.toolAim ?? -72);
    const L1 = 265 * u;
    const ex = hx + Math.cos(a) * L1, ey = hy + Math.sin(a) * L1;
    p.stroke([[hx, hy], [ex, ey]], 10 * u, "#7a5a34"); // hickory handle
    const px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2); // head axis
    p.poly([[ex - px * 46 * u, ey - py * 46 * u], [ex + px * 46 * u, ey + py * 46 * u], [ex + px * 30 * u - Math.cos(a) * 34 * u, ey + py * 30 * u - Math.sin(a) * 34 * u], [ex - px * 30 * u - Math.cos(a) * 34 * u, ey - py * 30 * u - Math.sin(a) * 34 * u]], "#3a3a40", 2 * u); // axe blade (one side) + adze (other side)
    p.poly([[ex + px * 46 * u, ey + py * 46 * u], [ex + px * 30 * u - Math.cos(a) * 34 * u, ey + py * 30 * u - Math.sin(a) * 34 * u], [ex + px * 14 * u - Math.cos(a) * 46 * u, ey + py * 14 * u - Math.sin(a) * 46 * u]], "#c9cfd6", 1.5 * u); // the cutting edge glint
  }
  if (opts.rifle) { // bolt rifle held upright at the right side, butt at the sole
    const rx0 = tcx + T.a * 1.35 + 16 * u;
    p.band([[rx0, sole - 4 * u], [rx0 - 6 * u, chin - 0.55 * HH]], "#6a4a2a", 12 * u, 1.8 * u, "round"); // wooden stock
    p.band([[rx0 - 6 * u, chin - 0.5 * HH], [rx0 - 10 * u, hc - 1.05 * H.b]], "#3a3a3e", 4.5 * u, 1.2 * u, "round"); // barrel
    p.dot(rx0 - 3 * u, torsoBot - 0.1 * HH, 4 * u, "#2b2b2e"); // bolt
    p.stroke([[rx0 - 8 * u, torsoBot + 0.25 * HH], [rx0 + 14 * u, torsoBot + 0.55 * HH]], 3 * u, "#4a3520"); // sling
  }
  if (opts.sword) { // officer's sword held out flat in front (the handover)
    const sy = torsoBot - 0.55 * HH;
    p.band([[tcx - 1.15 * T.a, sy + 8 * u], [tcx + 1.3 * T.a, sy - 8 * u]], "#c9cfd6", 8 * u, 1.6 * u, "round"); // blade
    p.band([[tcx - 1.25 * T.a, sy + 10 * u], [tcx - 0.95 * T.a, sy + 6 * u]], "#3a2c1c", 8 * u, 1.4 * u, "round"); // grip
    p.dot(tcx - 0.92 * T.a, sy + 5 * u, 6 * u, "#d9a845"); // guard
  }
  if (opts.preserver) { // a white life-preserver ring with orange segments, held out
    // in the right hand (Lituya shot 6: Ulrich hands it to his son). Same
    // hand-point + tilt compensation as bill/branch: the hand is
    // arms[1].pts[2] (the 'belly' pose); the ring hangs from it, centred
    // just below the hand so it reads as offered, not worn.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const cxr = hx + 10 * u, cyr = hy + 52 * u, R1 = 46 * u, R2 = 22 * u, Rm = (R1 + R2) / 2, Rw = R1 - R2;
    const g2 = p.g;
    g2.lineWidth = Rw; g2.strokeStyle = "#f4efe2"; g2.lineCap = "butt";
    g2.beginPath(); g2.arc(cxr, cyr, Rm, 0, Math.PI * 2); g2.stroke();
    g2.strokeStyle = "#c85a28"; // orange segments at the diagonals
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2;
      g2.beginPath(); g2.arc(cxr, cyr, Rm, a - 0.45, a + 0.45); g2.stroke(); }
    g2.lineWidth = 2.5 * u; g2.strokeStyle = "#2b2118";
    g2.beginPath(); g2.arc(cxr, cyr, R1, 0, Math.PI * 2); g2.stroke();
    g2.beginPath(); g2.arc(cxr, cyr, R2, 0, Math.PI * 2); g2.stroke();
  }
  if (opts.cert) { // certificate held at the belly: cream paper, seal, ruled lines (no text)
    const px0 = tcx - 0.62 * T.a, py0 = torsoBot - 0.78 * HH, pw = 1.24 * T.a, ph2 = 0.62 * HH;
    p.poly([[px0, py0], [px0 + pw, py0 - 6 * u], [px0 + pw, py0 + ph2], [px0, py0 + ph2 + 6 * u]], "#f2e6c8", 2.2 * u);
    for (let i = 0; i < 3; i++) p.stroke([[px0 + 14 * u, py0 + 26 * u + i * 20 * u], [px0 + pw - 14 * u, py0 + 20 * u + i * 20 * u]], 3 * u, "#8a7a5a");
    p.ell(px0 + pw - 30 * u, py0 + ph2 - 26 * u, 15 * u, 15 * u, "#b8282b", 2 * u);
    p.dot(px0 + pw - 30 * u, py0 + ph2 - 26 * u, 5 * u, "#e8c45a");
  }
  if (opts.kneeBandage) { // white bandage wrap on the right knee (sprained knee)
    const kx2 = cx + 20 * u, ky2 = (hipY + sole) / 2 - 6 * u;
    p.poly([[kx2 - 13 * u, ky2 - 19 * u], [kx2 + 13 * u, ky2 - 15 * u], [kx2 + 13 * u, ky2 + 17 * u], [kx2 - 13 * u, ky2 + 13 * u]], "#f2eee2", 2 * u);
    p.stroke([[kx2 - 13 * u, ky2 - 5 * u], [kx2 + 13 * u, ky2], [kx2 - 13 * u, ky2 + 6 * u]], 2.4 * u, "#c9bfa8");
  }
  if (arms.some((a) => a.swirl)) { // cuckoo swirl next to the temple
    const a = arms.find((x) => x.swirl), [hx, hy] = a.pts[2], ph = opts.swirl || 0, pts = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 4 + ph, r = (4 + i * 0.7) * u; pts.push([hx + Math.cos(t) * r, hy - 40 * u + Math.sin(t) * r]); }
    p.stroke(pts, 3 * u, "#ffffff"); p.stroke(pts, 1.4 * u, INK);
  }
};

 /** Profile figure facing right (Galveston fix round, S2): Cline in profile
 * looking out of the office window at the sea. Same 600x1000 card, same
 * sole (975) and head scale as romanFront, so the card's world size matches.
 * opts: same outfit key; L/R arm poses ('point' / 'hang' / 'belly');
 * expr ('sad' / 'worried' / 'stern' frown, else a dash mouth); headTilt.
 * walk + step (0..1 phase) + lift give the profile a walk cycle (Eastland
 * S3 fix round: the feet swing along canvas x, the walking direction, with
 * a bent knee — static when walk is unset, so the Galveston S2 figure is
 * unchanged). opts.basket draws a wicker picnic basket at the belly.
 * bob is ignored (the S2 figure is static). */
export const profileFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", headTilt = 0, seed = 3, L = "hang", R = "hang", walk = false, step = 0, lift = 45, basket = false } = opts;
  const skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, 0), W = 2 * H.a, u = W / 100;
  const ow = 5 * u, thick = thickAngle(rad(-120)), light = rad(-120);
  const sole = 975, legCol = mix(O.tunic, INK, 0.62), armCol = mix(O.tunic, INK, 0.5);
  const sad = expr === "sad" || expr === "worried" || expr === "stern" || expr === "frown";
  p.rot = null;
  // ---- legs (back leg first, darker). Walk: the feet swing forward/back
  // along canvas x (the walking direction in profile) and lift with a bent
  // knee, as in romanFront. Static when walk is unset. ----
  const legStep = (ph, hipX, footX0, col, footW) => {
    const sw = walk ? Math.sin(Math.PI * 2 * ph) : 0;
    const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * lift : 0;
    const fx = footX0 + sw * 34 * u, fy = 972 - up;
    p.stroke(curve([hipX, 688], [hipX + sw * 16 * u, 830 - up * 0.4], [fx, fy]), 9 * u, col);
    p.ell(fx + 6 * u, fy + 3 * u, footW, 7 * u, "#1c1a18", 2 * u);
  };
  legStep(step, 290, 288, mix(legCol, INK, 0.3), 15 * u);
  legStep(step + 0.5, 318, 320, legCol, 17 * u);
  // ---- back arm (behind the torso) ----
  const backArm = L === "belly" ? [[278, 365], [296, 500], [312, 560]] : [[278, 365], [272, 500], [268, 630]];
  p.stroke(curve(backArm[0], backArm[1], backArm[2]), 13 * u, armCol);
  p.dot(backArm[2][0], backArm[2][1], 5.5 * u);
  // ---- torso (profile: a narrow vertical oval) ----
  const tp = blobPts(303, 505, { a: 46, b: 185, nTop: 2.0, nBot: 2.6, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 });
  p.gradFill(tp, O.tunic, mul(O.tunic, SH_CLOTH), light);
  p.inkRing(tp, ow, thick);
  // shirt V + tie down the chest front
  p.poly([[330, 330], [346, 336], [332, 400]], "#f2ede0", 1.5 * u);
  if (O.tie) p.poly([[336, 335], [346, 335], [344, 420], [340, 440], [332, 420]], O.tie, 1.5 * u);
  p.stroke([[326, 340], [340, 430]], 2 * u, INK); // lapels
  p.stroke([[316, 340], [306, 430]], 2 * u, INK);
  p.band([[258, 665], [348, 665]], "#3a2a1a", 8 * u, 1.5 * u); // belt
  // ---- front arm (over the torso) ----
  if (R === "point") {
    p.stroke(curve([338, 360], [400, 352], [468, 340]), 14 * u, armCol);
    p.ell(470, 340, 10 * u, 8 * u, skin, 2 * u); // the hand
    p.stroke([[478, 340], [500, 338]], 3 * u, skin); // the pointing finger
  } else if (R === "belly") {
    p.stroke(curve([338, 360], [330, 500], [312, 560]), 13 * u, armCol);
    p.dot(312, 560, 5.5 * u);
  } else {
    p.stroke(curve([338, 360], [334, 500], [330, 630]), 13 * u, armCol);
    p.dot(330, 630, 5.5 * u);
  }
  if (basket || O.basket) { // a wicker picnic basket carried in front of the belly (profile)
    p.poly(rrect(306, 520, 392, 592, 6 * u), "#a8763a", 2 * u); // wicker body
    p.stroke([[306, 544], [392, 544]], 1.4 * u, "#7a5222"); // weave lines
    p.stroke([[306, 568], [392, 568]], 1.4 * u, "#7a5222");
    p.stroke(ellPts(349, 512, 30 * u, 16 * u, 180, 360, 0, 16), 2 * u, "#7a5222"); // the handle arc
    p.poly(rrect(314, 512, 384, 522, 3 * u), "#c9a24a", 1.5 * u); // the cloth lid on top
  }
  // ---- head (profile, facing right) ----
  p.rot = headTilt ? [rad(headTilt), 305, 300] : null;
  const hp = blobPts(318, 205, { a: 56, b: 66, nTop: 1.75, nBot: 2.3, egg: -0.12, asym: 0, rot: 0, noise: 0.008, seed: seed + 3 });
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, 56);
  p.inkRing(hp, ow, thick);
  p.poly([[360, 190], [384, 218], [364, 236]], skin, 2 * u); // the nose bump
  p.ell(290, 210, 8 * u, 12 * u, skin, 2 * u); // the ear
  if (O.hair) { // hair cap over the top-back of the head (ROUND 2: 14u, not
    // 20u — the 20u stroke read as a huge dark helmet/blob)
    p.stroke([[288, 238], [272, 200], [288, 165], [325, 152], [360, 168], [370, 195]], 14 * u, O.hair);
    p.stroke([[288, 232], [292, 262]], 7 * u, O.hair); // sideburn
  }
  p.dot(340, 195, 5 * u); // the eye
  if (sad) p.stroke([[330, 182], [350, 180]], 2 * u, INK); // a heavy brow
  if (O.glasses) { // round spectacles: one lens + temple arm + bridge to the nose
    p.stroke(ellPts(340, 195, 15 * u, 15 * u, 0, 360, 0, 24), 2 * u, INK);
    p.stroke([[326, 193], [288, 200]], 2 * u, INK);
    p.stroke([[354, 196], [368, 205]], 2 * u, INK);
  }
  if (O.moustache) p.ell(374, 240, 13 * u, 5 * u, O.moustache, 2 * u, 0, 360, 8); // the moustache under the nose
  if (sad) p.stroke(ellPts(374, 262, 10 * u, 8 * u, 200, 340, 0, 12), 2 * u, INK); // frown
  else p.stroke([[366, 260], [382, 260]], 2 * u, INK); // a dash mouth
  p.stroke([[305, 268], [300, 318]], 11 * u, skin); // the neck
  p.poly([[282, 312], [326, 312], [304, 342]], "#f2ede0", 1.5 * u); // the collar
  p.rot = null;
};

/** Lying figure (Galveston fix round, S10): a person lying flat on a plank,
 * head at canvas-left, feet at canvas-right, face up, arms gripping the
 * plank's near edge. Same 600x1000 card; the body centre is at canvas y 500,
 * so with the actor's y = 1.0 and s = 1.3 the body rests on a plank whose top
 * is at world y 2.17. opts: outfit key; expr ('sad' frown, else a dash). */
export const lieFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", seed = 3 } = opts;
  const skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, 0), W = 2 * H.a, u = W / 100;
  const ow = 5 * u, thick = thickAngle(rad(-120)), light = rad(-120);
  const bodyCol = O.dress || O.tunic, legCol = mix(O.tunic, INK, 0.62), armCol = mix(O.tunic, INK, 0.5);
  const sad = expr === "sad" || expr === "worried" || expr === "stern" || expr === "frown";
  p.rot = null;
  // ---- arms first (the body covers their shoulders; the hands grip below) ----
  p.stroke(curve([170, 460], [185, 540], [195, 605]), 12 * u, armCol);
  p.ell(195, 610, 10 * u, 8 * u, skin, 2 * u);
  p.stroke(curve([170, 540], [190, 570], [210, 612]), 12 * u, armCol);
  p.ell(210, 615, 10 * u, 8 * u, skin, 2 * u);
  // ---- body (a horizontal blob, head-left to hips-right) ----
  const bp = blobPts(310, 500, { a: 200, b: 62, nTop: 1.8, nBot: 2.4, egg: 0.05, asym: 0, rot: 0, noise: 0.006, seed: seed + 5 });
  p.gradFill(bp, bodyCol, mul(bodyCol, SH_CLOTH), light);
  p.inkRing(bp, ow, thick);
  p.band([[380, 442], [380, 558]], "#3a2a1a", 10 * u, 1.5 * u); // the belt across the waist
  // ---- legs (bare skin for a dress, trousers otherwise) ----
  const legFill = O.dress ? skin : legCol;
  p.stroke(curve([480, 470], [530, 472], [575, 480]), 10 * u, legFill);
  p.stroke(curve([480, 530], [530, 528], [575, 520]), 10 * u, legFill);
  p.ell(578, 480, 8 * u, 6 * u, "#1c1a18", 2 * u);
  p.ell(578, 520, 8 * u, 6 * u, "#1c1a18", 2 * u);
  // ---- head (face up: eyes across the head, mouth toward the chin) ----
  p.ell(78, 500, 52 * u, 52 * u, skin, ow);
  if (O.hair) p.ell(48, 500, 26 * u, 52 * u, O.hair, 2 * u); // hair on the crown (canvas-left)
  p.dot(78, 470, 5 * u); // the eyes, across the head
  p.dot(78, 530, 5 * u);
  if (sad) { p.stroke([[68, 456], [88, 456]], 2 * u, INK); p.stroke([[68, 516], [88, 516]], 2 * u, INK); } // heavy lids
  p.ell(92, 500, 6 * u, 4 * u, mul(skin, [0.85, 0.8, 0.8]), 0); // the nose
  if (sad) p.stroke(ellPts(100, 500, 10 * u, 8 * u, -60, 60, 0, 12), 2 * u, INK); // frown, corners toward the chin
  else p.stroke([[104, 492], [104, 508]], 2 * u, INK); // a dash mouth
};

/** loose helmet prop card (lifted off the old soldier) */
export const helmetCard = (p) => {
  const H = headBlob(3, 118, 0), u = 2 * H.a / 100, hc = 560, light = rad(-120), thick = thickAngle(light), ow = 5 * u;
  galea(p, H, 300, hc, light, thick, ow, true, u);
  const bandY = hc - H.b * 0.42, bp = ellPts(300, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  // dark inside visible from below
  p.ell(300, bandY, H.a * 1.05, 0.12 * H.b, "#2a221e", 0);
  p.shadedFill(bp, "#8f8a7e", mul("#8f8a7e", [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => { for (let i = 0; i < 9; i++) p.ell(300 + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
  p.poly(bp, null, ow * 0.9);
  p.band([[300 - H.a * 1.05, bandY], [300 + H.a * 1.05, bandY]], "#a88a4a", 7 * u, 1.8 * u, "round");
  cheeks(p, H, 300, hc, light, ow, true, u);
};

/** ZZZ for the sleeping guard */
export const fxZ = (p, t) => {
  const g = p.g; g.save(); g.font = "900 120px Arial Black, Arial"; g.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, x = 220 + i * 70 + Math.sin(k * 6) * 20, y = 700 - k * 500, s = 0.5 + k * 0.7;
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.lineWidth = 16; g.strokeStyle = INK; g.strokeText("Z", 0, 0); g.fillStyle = "#ffffff"; g.fillText("Z", 0, 0); g.restore();
  }
  g.restore();
};
/** falling leaf */
export const fxLeaf = (p, col) => { p.poly([[300, 380], [420, 470], [300, 620], [180, 470]], col, 14); p.stroke([[300, 400], [300, 600]], 8); };
/** dust cloud puff (k 0..1 growth) */
export const fxDust = (p, k, col = "#e8dcc4") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 90 + 150 * k; p.ell(300 + Math.cos(a) * r, 520 + Math.sin(a) * r * 0.6, 120 + 60 * k, 100 + 50 * k, col, 12); }
  p.ell(300, 520, 170 + 110 * k, 140 + 80 * k, col, 0);
  g.restore();
};
export const fxDrip = (p) => p.ell(300, 500, 40, 64, "#9fd4ff", 10);
/** vertical speed lines streaking past a falling car (k 0..1 fall progress) */
export const fxSpeed = (p, k) => {
  const g = p.g; g.save(); g.globalAlpha = 0.25 + 0.55 * k; g.strokeStyle = "#ffffff"; g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 60 + (i % 3) * 14, y0 = 80 + ((i * 137) % 300), len = 180 + k * 320;
    g.lineWidth = 5 + (i % 2) * 4;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + len); g.stroke();
  }
  g.restore();
};
/** saw sparks: a few bright yellow-orange starbursts (t 0..1 cycles the burst phase) */
export const fxSparks = (p, t) => {
  const g = p.g; g.save();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + t * 2, r = 30 + ((i * 53 + t * 200) % 120);
    const x = 300 + Math.cos(a) * r, y = 500 + Math.sin(a) * r * 0.7;
    g.strokeStyle = i % 2 ? "#ffd23e" : "#ff7a26"; g.lineWidth = 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke();
    p.dot(x, y, 6);
  }
  g.restore();
};
export const fxWood = (p, seed) => { p.poly([[200, 420], [400, 400], [420, 560], [230, 600]], "#5b3d22", 14); p.stroke([[240, 450], [380, 440]], 6, "#3a2614"); p.ell(330, 520, 26, 18, "#4d7a32", 0); };

export const headCenter = (seed = 3) => { const H = headBlob(seed, 118, 0), HH = 2 * H.b; return 975 - 1.38 * HH - 1.08 * HH - H.b; };

/** Emu — big flightless bird on the same 600x1000 design canvas (soles y=975).
 * opts: seed, step (0..1 walk phase), walk, run, peck (0..1 head-down, drinking/pecking),
 * tilt (deg lean), bob (small fraction, like romanFront), facing.
 * At s=1 the bird is ~1.8 m tall: head top ~y=180, soles 975. */
export const emuFront = (p, opts = {}) => {
  const { seed = 5, step = 0, walk = false, run = false, peck = 0, tilt = 0, bob = 0, facing = 0 } = opts;
  const light = rad(-120), thick = thickAngle(light), u = 2.2;
  const cx = 300 + 6 * u * facing, sole = 975;
  const FEATHER = "#6a5238", FEATHER_D = "#4a3826", FEATHER_L = "#8a6a44", NECK = "#8a6a48", LEG = "#9a8a72", BEAK = "#3a2a1e", HEAD = "#8a6a4a";
  const ow = 5 * u;
  const lean = (run ? 42 : 8) + peck * 26;
  const headY = 250 + peck * 520 + bob * 40; // head drops to near the ground when pecking/drinking
  const headX = cx + lean + (run ? 18 : 0);
  const bodyY = 640 + bob * 100;
  p.rot = tilt ? [rad(tilt), cx, bodyY] : null;
  // ---- legs: long, two-toed feet pointing forward ----
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0);
    const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * (run ? 70 : 45) : 0;
    const hx = cx + side * 26 * u, fx = cx + side * 34 * u, fy = sole - 4 * u - up;
    const kx = (hx + fx) / 2 + side * (2 * u + up * 0.1), ky = (bodyY + 90 + fy) / 2 - up * 0.06;
    p.stroke(curve([hx, bodyY + 80], [kx, ky], [fx, fy]), 6.5 * u, LEG);
    for (const ta of [-0.5, 0, 0.5]) // three toes fanning forward
      p.stroke([[fx, fy], [fx + Math.sin(ta) * 26 * u + 16 * u, fy + Math.cos(ta) * 2 * u]], 4 * u, LEG);
  }
  // ---- neck: S-curve band from the body up to the head (drawn before the body so the base is tucked in) ----
  const neckPts = curve([cx - 6 * u, bodyY - 70], [cx - 22 * u, (bodyY + headY) / 2], [headX, headY + 26]);
  p.band(neckPts, NECK, 38 * u, 2 * u, "round");
  // ---- body: big shaggy oval ----
  const B = { a: 150, b: 125, nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0.04 * facing, rot: 0, noise: 0.02, seed: seed + 7 };
  const bp = blobPts(cx, bodyY, B);
  p.shadedFill(bp, FEATHER, mul(FEATHER, [0.62, 0.6, 0.66]), light, 150);
  p.clip(bp, () => { // shaggy feather strokes inside the body
    for (let i = 0; i < 16; i++) {
      const a = rnd(seed, i) * Math.PI * 2, rr = 0.55 + rnd(seed, i + 40) * 0.4;
      const x = cx + Math.cos(a) * 150 * rr, y = bodyY + Math.sin(a) * 125 * rr;
      p.stroke([[x, y], [x + (rnd(seed, i + 80) - 0.5) * 36 * u, y + 10 * u + rnd(seed, i + 120) * 14 * u]], 2.2 * u, i % 2 ? FEATHER_L : FEATHER_D);
    }
  });
  p.inkRing(bp, ow, thick);
  // ---- tail tuft at the rear ----
  for (let i = 0; i < 3; i++)
    p.ell(cx - 150 + i * 8 * u, bodyY - 40 + i * 22 * u, 34 * u, 16 * u, i % 2 ? FEATHER_D : FEATHER_L, ow * 0.6);
  // ---- wing: darker folded wing on the near side ----
  p.ell(cx + 30 * u, bodyY + 10 * u, 95 * u, 70 * u, FEATHER_D, ow * 0.8);
  p.stroke([[cx - 20 * u, bodyY - 30 * u], [cx + 90 * u, bodyY + 20 * u]], 2 * u, FEATHER_L);
  // ---- head: small, dark-capped, with a flat beak ----
  p.ell(headX, headY, 34 * u, 28 * u, HEAD, ow * 0.9);
  p.ell(headX - 6 * u, headY - 12 * u, 26 * u, 14 * u, FEATHER_D, 0); // dark crown cap
  p.poly([[headX + 22 * u, headY - 4 * u], [headX + 62 * u, headY + 6 * u], [headX + 22 * u, headY + 12 * u]], BEAK, 2 * u); // beak, pointing forward
  p.dot(headX + 8 * u, headY - 8 * u, 5.5 * u); // dot eye
  p.dot(headX + 10 * u, headY - 10 * u, 1.8 * u, "#ffffff"); // eye glint
  p.rot = null;
};

/** Black bear — quadruped on the same 600x1000 design canvas (soles y=975).
 * Drawn in 3/4 view, head at the right end, so it reads from a front-ish camera.
 * opts: seed, step (0..1 walk phase), walk, run, snatch (0..1 head down to the
 * line/trout), tilt (deg lean), bob, facing. At s=1 the bear is ~1.9 m long,
 * shoulder ~1.1 m — use s 0.9-1.1 in the world. */
export const bearFront = (p, opts = {}) => {
  const { seed = 5, step = 0, walk = false, run = false, snatch = 0, tilt = 0, bob = 0, facing = 0 } = opts;
  const light = rad(-120), thick = thickAngle(light), u = 2.2;
  const cx = 300 + 6 * u * facing, sole = 975;
  const FUR = "#6a4a2a", FUR_D = "#4a3018", FUR_L = "#8a6a3e", SNOUT = "#a0825a", NOSE = "#2a1e14";
  const ow = 5 * u;
  const bodyY = 640 + bob * 60;
  const headX = 440 - snatch * 50, headY = 560 + snatch * 250 + bob * 40; // head shifted left: the bigger snout (below) must stay on the 600-wide canvas
  p.rot = tilt ? [rad(tilt), cx, bodyY] : null;
  // ---- far legs (darker, drawn first so the body overlaps their tops) ----
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0);
    const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * (run ? 60 : 35) : 0;
    const hx = cx + side * 115, fx = hx + side * 12, fy = sole - 4 * u - up;
    p.stroke(curve([hx, bodyY + 80], [(hx + fx) / 2, (bodyY + 80 + fy) / 2], [fx, fy]), 16 * u, FUR_D); // the old 9*u legs read as insect sticks (cast test f0860)
    p.ell(fx, fy, 24 * u, 11 * u, FUR_D, ow * 0.7); // paw
  }
  // ---- body: big shaggy oval (shorter than the old a=175 — that read as a dachshund) ----
  const B = { a: 150, b: 130, nTop: 2.2, nBot: 2.6, egg: 0.1, asym: 0.04 * facing, rot: 0, noise: 0.02, seed: seed + 7 };
  const bp = blobPts(cx, bodyY, B);
  p.shadedFill(bp, FUR, mul(FUR, [0.62, 0.6, 0.66]), light, 150);
  p.clip(bp, () => { // shaggy fur strokes inside the body
    for (let i = 0; i < 16; i++) {
      const a = rnd(seed, i) * Math.PI * 2, rr = 0.55 + rnd(seed, i + 40) * 0.4;
      const x = cx + Math.cos(a) * 150 * rr, y = bodyY + Math.sin(a) * 130 * rr;
      p.stroke([[x, y], [x + (rnd(seed, i + 80) - 0.5) * 36 * u, y + 10 * u + rnd(seed, i + 120) * 14 * u]], 2.2 * u, i % 2 ? FUR_L : FUR_D);
    }
  });
  p.inkRing(bp, ow, thick);
  // ---- shoulder hump + tail (the hump is the same fur as the body now — the old lighter blob read as a separate animal) ----
  p.ell(cx + 80 * u, bodyY - 70 * u, 60 * u, 38 * u, FUR, ow * 0.7);
  p.ell(cx - 178, bodyY - 10, 18 * u, 14 * u, FUR_D, ow * 0.7);
  // ---- near legs (drawn after the body so they read in front) ----
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0) + 0.25; // near pair half a beat off the far pair
    const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * (run ? 60 : 35) : 0;
    const hx = cx + side * 115, fx = hx + side * 12, fy = sole - 4 * u - up;
    p.stroke(curve([hx, bodyY + 80], [(hx + fx) / 2, (bodyY + 80 + fy) / 2], [fx, fy]), 16 * u, FUR);
    p.ell(fx, fy, 24 * u, 11 * u, FUR, ow * 0.7); // paw
  }
  // ---- neck + head: bigger, with a long blunt snout and a dark nose ----
  p.ell(cx + 135, bodyY - 30, 62 * u, 55 * u, FUR, ow * 0.8); // neck, tucked into the body
  p.ell(headX, headY, 62 * u, 54 * u, FUR, ow * 0.9);
  for (const s of [-1, 1]) p.ell(headX + s * 28 * u, headY - 38 * u, 22 * u, 19 * u, FUR_D, ow * 0.7); // round ears
  p.ell(headX + 48 * u, headY + 12 * u, 42 * u, 26 * u, SNOUT, ow * 0.7); // blunt snout
  p.ell(headX + 62 * u, headY + 6 * u, 13 * u, 10 * u, NOSE, 0); // nose
  p.dot(headX + 14 * u, headY - 12 * u, 5.5 * u); // dot eye
  p.dot(headX + 16 * u, headY - 14 * u, 1.8 * u, "#ffffff"); // eye glint
  if (snatch > 0.6) { // jaws open on the trout when the head is down
    p.poly([[headX + 30 * u, headY + 26 * u], [headX + 62 * u, headY + 34 * u], [headX + 34 * u, headY + 40 * u]], "#5a1e28", 1.5 * u);
  }
  p.rot = null;
};

/** Flame tongues for a burning head / roof fire (fx card, t 0..1 flicker phase). */
export const fxFlame = (p, t) => {
  const g = p.g; g.save();
  for (let i = -1; i <= 1; i++) {
    const h = 200 + Math.sin(t * 6.28 + i * 2.1) * 45 + (i === 0 ? 70 : 0);
    const x = 300 + i * 55;
    g.fillStyle = i === 0 ? "#ff7a26" : "#ffb02e";
    g.beginPath(); g.moveTo(x - 36, 700); g.quadraticCurveTo(x - 46, 700 - h * 0.6, x, 700 - h); g.quadraticCurveTo(x + 46, 700 - h * 0.6, x + 36, 700); g.closePath(); g.fill();
  }
  g.fillStyle = "#ffe28a"; g.beginPath(); g.ellipse(300, 640, 42, 60, 0, 0, 7); g.fill();
  g.restore();
};

/** Grey smoke curls rising (fx card, t 0..1 rise phase). */
export const fxSmoke = (p, t) => {
  const g = p.g; g.save(); g.globalAlpha = 0.75;
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, y = 750 - k * 420, x = 300 + Math.sin(t * 4 + i * 2.1) * 40;
    g.fillStyle = `rgba(130,130,135,${0.55 * (1 - k)})`;
    g.beginPath(); g.ellipse(x, y, 34 + k * 30, 28 + k * 24, 0, 0, 7); g.fill();
  }
  g.restore();
};


/** Wojtek — upright soldier bear on the 600x1000 design canvas (soles y=975).
 * opts: pose attention|cub|paw|carry|salute|wave|sit|march, helmet, stripes,
 * crate, sack, step, walk, bob, tilt, blink, seed, wv (wave phase).
 * Syrian brown bear: warm brown fur, pale snout/belly, round ears. */
export const wojtekFront = (p, opts = {}) => {
  const { pose = "attention", helmet = false, stripes = false, crate = false,
    sack = false, step = 0, walk = false, bob = 0, tilt = 0, blink = 0, seed = 7, wv = 0 } = opts;
  const light = rad(-120), thick = thickAngle(light), u = 2.2, cx = 300, sole = 975;
  const FUR = "#7a5636", FUR_D = "#543a22", FUR_L = "#9a7448", BELLY = "#c8a878", SNOUT = "#d8bc92", NOSE = "#2a1e14";
  const ow = 5 * u, cub = pose === "cub", sit = pose === "sit";
  const bodyY = (cub ? 760 : sit ? 720 : 650) + bob * 60;
  const bodyA = cub ? 118 : 148, bodyB = cub ? 105 : 165;
  const headR = cub ? 118 : 104;
  const headY = bodyY - bodyB - headR * 0.62;
  p.rot = tilt ? [rad(tilt), cx, bodyY] : null;
  // ---- hind legs + big paws (cub/sit: paws splayed at the base) ----
  for (const side of [-1, 1]) {
    if (cub || sit) {
      p.ell(cx + side * bodyA * 0.82, sole - 42, 58, 40, FUR, ow * 0.8);
      for (let tI = -1; tI <= 1; tI++) p.stroke([[cx + side * bodyA * 0.82 + tI * 26, sole - 66], [cx + side * bodyA * 0.82 + tI * 30, sole - 92]], 5 * u, FUR_D);
    } else {
      const ph = step + (side > 0 ? 0.5 : 0);
      const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * 46 : 0;
      const hx = cx + side * 72, fx = cx + side * 84, fy = sole - 26 - up;
      p.stroke(curve([hx, bodyY + bodyB * 0.55], [(hx + fx) / 2 + side * 14, (bodyY + fy) / 2], [fx, fy]), 30 * u, FUR);
      p.ell(fx + side * 8, fy + 8, 52, 27, FUR, ow * 0.8);
      for (let tI = -1; tI <= 1; tI++) p.stroke([[fx + side * 34 + tI * 6, fy - 2 + tI * 12], [fx + side * 58 + tI * 6, fy - 4 + tI * 12]], 4 * u, FUR_D);
    }
  }
  // ---- arms behind body for attention/march swing ----
  const armPts = (side) => {
    const sx = cx + side * bodyA * 0.98, sy = bodyY - bodyB * 0.55;
    if (pose === "salute" && side > 0) return [[sx, sy], [cx + bodyA * 1.28, sy + 66], [cx + headR * 0.82, headY - headR * 0.42]];
    if (pose === "paw" && side > 0) return [[sx, sy], [cx + bodyA * 1.34, sy - 70], [cx + bodyA * 1.42, sy - 205]];
    if (pose === "wave" && side > 0) return [[sx, sy], [cx + bodyA * 1.3, sy - 80], [cx + bodyA * 1.34 + Math.sin(wv) * 34, sy - 225]];
    if (crate || pose === "carry") return [[sx, sy], [cx + side * bodyA * 1.18, sy + 150], [cx + side * 118, bodyY + 96]];
    if (cub) return [[sx, sy + 30], [cx + side * bodyA * 1.22, sy + 130], [cx + side * bodyA * 0.95, sole - 150]];
    if (sit && side > 0) return [[sx, sy], [cx + bodyA * 1.3, sy - 60], [cx + bodyA * 1.3 + Math.sin(wv) * 30, sy - 200]];
    const sw = walk ? Math.sin(Math.PI * 2 * (step + (side > 0 ? 0.5 : 0))) * 26 : 0;
    return [[sx, sy], [cx + side * bodyA * 1.34, sy + 165], [cx + side * bodyA * 1.24 + sw, bodyY + bodyB * 0.62]];
  };
  for (const side of [-1, 1]) {
    const pts = armPts(side);
    p.stroke(curve(pts[0], pts[1], pts[2]), 27 * u, FUR);
    p.ell(pts[2][0], pts[2][1], 40, 36, FUR, ow * 0.75);
    for (let tI = -1; tI <= 1; tI++) p.stroke([[pts[2][0] + tI * 18, pts[2][1] - 26], [pts[2][0] + tI * 22, pts[2][1] - 48]], 4 * u, FUR_D);
    if (stripes && side > 0 && pose !== "carry") { // corporal chevrons on the upper arm
      for (let k = 0; k < 2; k++) {
        const yy = pts[0][1] + 52 + k * 34;
        p.stroke([[pts[0][0] + 6, yy], [pts[0][0] + 46, yy + 22], [pts[0][0] + 86, yy]], 9 * u, "#e8c84a");
      }
    }
  }
  // ---- body + belly ----
  const B = { a: bodyA, b: bodyB, nTop: 2.2, nBot: 2.6, egg: 0.14, asym: 0, rot: 0, noise: 0.02, seed: seed + 7 };
  const bp = blobPts(cx, bodyY, B);
  p.shadedFill(bp, FUR, mul(FUR, [0.62, 0.6, 0.66]), light, bodyA);
  p.clip(bp, () => {
    for (let i = 0; i < 18; i++) {
      const a = rnd(seed, i) * Math.PI * 2, rr = 0.5 + rnd(seed, i + 40) * 0.45;
      const x = cx + Math.cos(a) * bodyA * rr, y = bodyY + Math.sin(a) * bodyB * rr;
      p.stroke([[x, y], [x + (rnd(seed, i + 80) - 0.5) * 34 * u, y + 12 * u + rnd(seed, i + 120) * 12 * u]], 2.2 * u, i % 2 ? FUR_L : FUR_D);
    }
  });
  p.inkRing(bp, ow, thick);
  p.ell(cx, bodyY + bodyB * 0.28, bodyA * 0.58, bodyB * 0.58, BELLY, ow * 0.55);
  if (stripes && (pose === "carry" || crate)) { // chevrons on chest patch when arms hold the crate
    for (let k = 0; k < 2; k++) { const yy = bodyY - bodyB * 0.62 + k * 36; p.stroke([[cx - 44, yy], [cx, yy + 26], [cx + 44, yy]], 10 * u, "#e8c84a"); }
  }
  // ---- crate of shells held at the belly ----
  if (crate || pose === "carry") {
    const cw2 = 150, ch2 = 118, cy2 = bodyY + 92;
    for (let i = -1; i <= 1; i++) { // shell tips poking above the crate rim
      p.poly([[cx + i * 82 - 26, cy2 - ch2 + 16], [cx + i * 82, cy2 - ch2 - 58], [cx + i * 82 + 26, cy2 - ch2 + 16]], "#8a8a72", 2 * u);
      p.ell(cx + i * 82, cy2 - ch2 + 18, 27, 13, "#6a6a52", 1.6 * u);
    }
    const cp = [[cx - cw2, cy2 - ch2], [cx + cw2, cy2 - ch2], [cx + cw2 - 14, cy2 + ch2], [cx - cw2 + 14, cy2 + ch2]];
    p.shadedFill(cp, "#9a7a52", mul("#9a7a52", [0.66, 0.62, 0.7]), light, cw2);
    p.poly(cp, null, ow * 0.85);
    for (const yy of [-0.45, 0.05, 0.55]) p.stroke([[cx - cw2 + 8, cy2 + yy * ch2], [cx + cw2 - 8, cy2 + yy * ch2]], 4 * u, "#6e5236");
    p.stroke([[cx - cw2 + 10, cy2 - ch2 + 8], [cx + cw2 - 24, cy2 + ch2 - 8]], 5 * u, "#6e5236");
    p.stroke([[cx + cw2 - 10, cy2 - ch2 + 8], [cx - cw2 + 24, cy2 + ch2 - 8]], 5 * u, "#6e5236");
    for (const side of [-1, 1]) p.ell(cx + side * 118, bodyY + 96, 42, 38, FUR, ow * 0.75); // paws gripping over the crate
  }
  // ---- burlap sack around the cub ----
  if (sack) {
    const sp = [[cx - 168, sole - 8], [cx - 150, sole - 300], [cx - 96, sole - 372], [cx + 96, sole - 372], [cx + 150, sole - 300], [cx + 168, sole - 8]];
    p.shadedFill(sp, "#b09a6a", mul("#b09a6a", [0.68, 0.64, 0.72]), light, 150);
    p.poly(sp, null, ow * 0.85);
    for (let i = 0; i < 7; i++) p.stroke([[cx - 140 + i * 46, sole - 340], [cx - 148 + i * 48, sole - 30]], 2.4 * u, "#8a744a");
    for (let i = 0; i < 4; i++) p.stroke([[cx - 158, sole - 290 + i * 74], [cx + 158, sole - 282 + i * 74]], 2.4 * u, "#8a744a");
    p.stroke([[cx - 104, sole - 366], [cx + 104, sole - 366]], 12 * u, "#7a5f36"); // tied rim under the chin
  }
  // ---- head: round ears, broad muzzle, dot eyes ----
  for (const side of [-1, 1]) {
    p.ell(cx + side * headR * 0.74, headY - headR * 0.74, headR * 0.4, headR * 0.38, FUR_D, ow * 0.8);
    p.ell(cx + side * headR * 0.74, headY - headR * 0.74, headR * 0.2, headR * 0.18, BELLY, 0);
  }
  const HB = { a: headR, b: headR * 0.94, nTop: 2.3, nBot: 2.5, egg: 0.06, asym: 0, rot: 0, noise: 0.015, seed: seed + 3 };
  const hp = blobPts(cx, headY, HB);
  p.shadedFill(hp, FUR, mul(FUR, [0.66, 0.63, 0.7]), light, headR);
  p.inkRing(hp, ow, thick);
  p.ell(cx, headY + headR * 0.42, headR * 0.52, headR * 0.4, SNOUT, ow * 0.6);
  p.ell(cx, headY + headR * 0.24, headR * 0.24, headR * 0.16, NOSE, 0);
  p.stroke([[cx, headY + headR * 0.4], [cx, headY + headR * 0.56]], 3 * u, NOSE);
  p.stroke([[cx - headR * 0.2, headY + headR * 0.66], [cx, headY + headR * 0.58], [cx + headR * 0.2, headY + headR * 0.66]], 3 * u, NOSE);
  for (const side of [-1, 1]) {
    if (blink) p.stroke([[cx + side * headR * 0.42 - 16, headY - headR * 0.18], [cx + side * headR * 0.42 + 16, headY - headR * 0.18]], 5 * u, NOSE);
    else { p.dot(cx + side * headR * 0.42, headY - headR * 0.18, 10); p.dot(cx + side * headR * 0.42 + 4, headY - headR * 0.18 - 4, 3.4, "#ffffff"); }
    p.stroke([[cx + side * headR * 0.24, headY - headR * 0.46], [cx + side * headR * 0.58, headY - headR * 0.5]], 5 * u, FUR_D); // brow
  }
  // ---- oversized army helmet ----
  if (helmet) {
    const hy = headY - headR * 0.52;
    const dome = ellPts(cx, hy, headR * 1.22, headR * 0.92, 180, 360, 0, 40);
    dome.push([cx + headR * 1.22, hy + 8], [cx - headR * 1.22, hy + 8]);
    p.shadedFill(dome, "#6a6e4e", mul("#6a6e4e", [0.6, 0.62, 0.7]), light, headR);
    p.inkRing(dome, ow * 0.85, thick);
    p.ell(cx, hy + 10, headR * 1.42, headR * 0.2, "#5a5e42", ow * 0.8); // wide brim
    p.stroke([[cx - headR * 0.5, hy - headR * 0.62], [cx - headR * 0.18, hy - headR * 0.8]], 6 * u, "#8a8e6a");
  }
  p.rot = null;
};

/** Franz in parachute suit: bulky fabric canopy/wings behind the man.
 * opts.suit 'open'|'worn'|'limp', opts.flap phase, rest passed to romanFront. */
export const franzFront = (p, opts = {}) => {
  const suit = opts.suit || 'worn', flap = Math.sin(opts.flap || 0) * 14;
  const FAB = "#c8b088", FAB_D = "#9a7c54", FAB_L = "#e2cda2";
  p.rot = null;
  if (suit === 'open') {
    // big scalloped canopy dome over head + wing fabric to raised hands
    const dome = [];
    for (let i = 0; i <= 24; i++) { const a = Math.PI * (i / 24); dome.push([300 - Math.cos(a) * 262, 300 - Math.sin(a) * 252 + flap * Math.sin(a)]); }
    for (let i = 6; i >= 0; i--) dome.push([300 - 262 + i * 87, 312 + (i % 2 ? 34 : 0) + flap * 0.4]);
    p.shadedFill(dome, FAB, mul(FAB, [0.66, 0.62, 0.7]), rad(-120), 260);
    p.poly(dome, null, 11);
    for (let i = -3; i <= 3; i++) p.stroke([[300 + i * 18, 292], [300 + i * 82, 96 + Math.abs(i) * 34 + flap]], 5, FAB_D);
    for (const sd of [-1, 1]) {
      const wing = [[300 + sd * 70, 360], [300 + sd * 268, 300 + flap], [300 + sd * 238, 560], [300 + sd * 92, 640]];
      p.shadedFill(wing, FAB_L, mul(FAB_L, [0.68, 0.64, 0.72]), rad(-120), 160); p.poly(wing, null, 10);
      p.stroke([[300 + sd * 84, 430], [300 + sd * 246, 430 + flap * 0.5]], 5, FAB_D);
      p.stroke([[300 + sd * 88, 540], [300 + sd * 238, 540]], 5, FAB_D);
    }
  } else if (suit === 'limp') {
    // failed: narrow sagging fabric drooping either side, no dome
    for (const sd of [-1, 1]) {
      const droop = [[300 + sd * 56, 250], [300 + sd * 168, 300 + flap], [300 + sd * 138, 620], [300 + sd * 178, 820], [300 + sd * 84, 760], [300 + sd * 66, 500]];
      p.shadedFill(droop, FAB, mul(FAB, [0.6, 0.58, 0.66]), rad(-120), 120); p.poly(droop, null, 10);
      p.stroke([[300 + sd * 110, 340], [300 + sd * 116, 720]], 5, FAB_D);
      p.stroke([[300 + sd * 148, 420 + flap], [300 + sd * 142, 780]], 5, FAB_D);
    }
    const cap = [[212, 262], [244, 168], [356, 168], [388, 262], [330, 226], [270, 226]];
    p.shadedFill(cap, FAB_L, mul(FAB_L, [0.66, 0.62, 0.7]), rad(-120), 90); p.poly(cap, null, 9);
  } else {
    // worn: bulky folded canopy bundle behind shoulders/back, wing flaps at sides
    const bundle = [[118, 330], [168, 238], [300, 206], [432, 238], [482, 330], [452, 640], [392, 790], [208, 790], [148, 640]];
    p.shadedFill(bundle, FAB, mul(FAB, [0.66, 0.62, 0.7]), rad(-120), 190); p.poly(bundle, null, 11);
    for (let i = -2; i <= 2; i++) p.stroke([[300 + i * 62, 250], [300 + i * 78, 760]], 5, FAB_D);
    for (const yy of [380, 520, 660]) p.stroke([[150, yy + flap * 0.3], [450, yy - flap * 0.3]], 5, FAB_D);
    for (const sd of [-1, 1]) {
      const wing = [[300 + sd * 96, 420], [300 + sd * 252, 500 + flap], [300 + sd * 210, 720], [300 + sd * 104, 660]];
      p.shadedFill(wing, FAB_L, mul(FAB_L, [0.68, 0.64, 0.72]), rad(-120), 130); p.poly(wing, null, 9);
    }
  }
  romanFront(p, opts.who || 'franz', opts);
  // harness straps over torso to the fabric
  p.stroke([[238, 380], [362, 620]], 13, "#5a4030"); p.stroke([[362, 380], [238, 620]], 13, "#5a4030");
  p.ell(300, 500, 26, 26, "#d9a845", 6);
};
