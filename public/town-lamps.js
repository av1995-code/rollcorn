// The street lamps, which every part of town uses.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // the lamps on Clinton and Dubuque: a black iron post and one white globe
  T.model("lamp", { w: 1, h: 13, d: 1 }, function (k) {
    var iron = M.paint("#121314", { rough: 0.42 }); k.plot = [-36, 36, -36, 36];
    k.group(function () { k.box(-0.72, 0.72, 0, 0.35, -0.72, 0.72, iron, { all: true }); k.lathe([[0.62, 0.35], [0.62, 1.7], [0.50, 1.95], [0.40, 2.05], [0.34, 2.6], [0.26, 3.0], [0.20, 6], [0.17, 10.6], [0.30, 10.75], [0.30, 10.95], [0.18, 11.05], [0.34, 11.45], [0.46, 11.6]], 0, 0, iron, { n: 12 }); });
    k.ball([0, 12.42, 0], 0.88, M.light("#ffedcf", 3.2), { n: 14 }); k.light(0, 12.4, 0, "#ffe2b4", 1.5, { r: 0.8 }); k.halo(0, 12.4, 0, 2.6, "#ffe6c0", 0.22);
  });

  // at the corners: a dark blue-gray post with two bell lamps on arms
  T.model("lamp-bell", { w: 1, h: 17, d: 1 }, function (k) {
    var post = M.paint("#2b3440", { rough: 0.42 }); k.plot = [-36, 36, -36, 36];
    k.group(function () { k.box(-0.8, 0.8, 0, 0.3, -0.8, 0.8, post, { all: true }); k.lathe([[0.66, 0.3], [0.60, 1.3], [0.40, 1.7], [0.30, 3.0], [0.22, 8], [0.17, 15.6], [0.24, 15.7], [0.24, 16.0], [0.10, 16.2], [0.05, 17]], 0, 0, post, { n: 12 });
      [-1, 1].forEach(function (s) { k.tube(k.curve([[0, 14.6, 0], [s * 0.9, 15.6, 0], [s * 2.0, 15.9, 0], [s * 2.7, 15.5, 0], [s * 2.8, 14.9, 0]], 4), 0.07, post, { n: 5 }); k.lathe([[0.86, 13.7], [0.80, 13.95], [0.52, 14.35], [0.26, 14.75], [0.14, 14.95], [0.06, 15.1]], s * 2.8, 0, post, { n: 12 }); k.ball([s * 2.8, 13.78, 0], [0.52, 0.34, 0.52], M.light("#ffe9c6", 6), { n: 10 }); }); });
    [-1, 1].forEach(function (s) { k.light(s * 2.8, 13.5, 0, "#ffdfae", 1.15, { r: 0.5, down: true }); k.halo(s * 2.8, 13.6, 0, 2.2, "#ffe2b8", 0.24); });
  });
})();
