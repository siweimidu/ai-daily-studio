/**
 * Master Deterministic Video Deck Runtime (deck-runtime.js)
 * Exposes `window.AIDailyDeck` for both 60fps interactive `showcase.html`
 * and headless Chromium parallel frame capture (`ai_daily_studio/render/fast_render.py`).
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;
  const SLIDE_TRANSITION_MS = 460;

  const BG_STYLES = {
    mobius_silk: `<svg class="ad-bg-mobius" viewBox="0 0 1920 1080" fill="none"><path d="M1743.8 344.9L1748.0 368.8L1748.2 393.5L1744.3 418.8L1736.4 444.6L1724.6 470.7L1708.9 497.0L1689.3 523.3L1666.2 549.4L1639.4 575.1L1609.3 600.4L1576.0 625.1L1539.6 649.0L1500.4 671.9L1458.7 693.8L1414.6 714.4L1368.5 733.8L1320.5 751.7L1271.0 768.1L1220.2 782.9L1168.4 796.0L1115.9 807.3L1063.1 816.8L1010.1 824.4L957.2 830.1L904.9 833.8L853.2 835.7L802.6 835.6L753.2 833.5L705.3 829.6L659.2 823.8L615.0 816.2L573.0 806.8L533.3 795.7L496.3 783.0L461.9 768.8L430.4 753.2L401.8 736.2L376.4 718.0L354.1 698.7L335.0 678.3L319.2 657.1L306.8 635.2L297.6 612.6L291.8 589.5L289.3 566.0L290.0 542.3L293.9 518.4L300.9 494.6L311.0 470.9L323.9 447.5L339.7 424.4L358.2 401.8L379.2 379.8L402.6 358.5L428.3 338.0L456.0 318.3L485.7 299.7L517.1 282.0L550.0 265.5L584.3 250.2L619.8 236.2L656.4 223.4L693.7 212.0L731.8 201.9L770.2 193.3L809.0 186.1L847.9 180.4L886.7 176.1L925.4 173.3L963.6 172.0L1001.3 172.2L1038.3 173.8L1074.5 176.8L1109.7 181.3L1143.9 187.1L1176.8 194.4L1208.3 202.9L1238.5 212.7L1267.1 223.8L1294.0 236.1L1319.2 249.5L1342.6 264.0L1364.1 279.6L1383.7 296.1L1401.2 313.6L1416.7 331.9L1430.0 351.1L1441.2 371.0L1450.2 391.5L1456.9 412.7L1461.5 434.4L1463.7 456.5L1463.7 479.0L1461.4 501.9L1456.8 524.9L1450.0 548.2L1441.0 571.5L1429.7 594.8L1416.2 618.0L1400.6 641.0L1382.9 663.9L1363.2 686.3L1341.4 708.4L1317.8 730.0L1292.3 751.0L1265.1 771.3L1236.2 790.9L1205.7 809.7L1173.9 827.6L1140.6 844.5L1106.2 860.3L1070.8 875.0L1034.3 888.5L997.2 900.7L959.4 911.6L921.1 921.1L882.6 929.2L843.9 935.7L805.3 940.7L767.0 944.0L729.1 945.8L691.8 945.9L655.4 944.3L620.0 941.0L585.7 935.9L552.9 929.2L521.7 920.8L492.2 910.7L464.7 899.0L439.3 885.6L416.2 870.7L395.6 854.3L377.6 836.3L362.3 817.0L349.9 796.4L340.5 774.5L334.2 751.6L331.1 727.5L331.2 702.6L334.6 676.9L341.4 650.4L351.5 623.5L364.9 596.1L381.7 568.4L401.8 540.6L425.1 512.7L451.6 485.1L481.1 457.7L513.5 430.7L548.7 404.4L586.6 378.7L626.9 354.0L669.5 330.2L714.2 307.6L760.7 286.2L808.8 266.3L858.3 247.8L908.8 231.0L960.2 215.8L1012.2 202.5L1064.4 191.0L1116.5 181.5L1168.4 174.0L1219.6 168.5L1270.0 165.0L1319.2 163.7L1366.8 164.4L1412.8 167.3L1456.7 172.2L1498.4 179.1L1537.5 188.1L1573.9 199.0L1607.3 211.7L1637.6 226.2L1664.5 242.4L1687.9 260.2L1707.6 279.5L1723.6 300.1L1735.7 322.0Z" stroke="rgba(158, 134, 108, 0.36)" stroke-width="2" stroke-dasharray="12 10"/><path d="M1650.6 366.9L1654.9 390.1L1655.7 414.0L1653.1 438.4L1647.0 463.2L1637.6 488.3L1624.7 513.6L1608.6 538.9L1589.3 564.1L1566.9 589.1L1541.5 613.6L1513.2 637.7L1482.3 661.1L1448.8 683.8L1412.9 705.5L1374.9 726.3L1334.9 746.0L1293.1 764.5L1249.8 781.6L1205.1 797.4L1159.4 811.7L1112.8 824.5L1065.6 835.7L1018.0 845.2L970.2 853.0L922.6 859.1L875.3 863.4L828.6 866.0L782.7 866.7L737.8 865.7L694.2 862.9L652.1 858.3L611.6 852.0L573.0 844.0L536.5 834.4L502.1 823.2L470.2 810.4L440.8 796.2L414.0 780.6L390.0 763.8L368.9 745.7L350.8 726.5L335.6 706.4L323.6 685.3L314.7 663.4L309.0 640.9L306.4 617.8L307.0 594.2L310.7 570.3L317.5 546.2L327.4 522.0L340.3 497.9L356.0 473.8L374.6 450.1L395.8 426.7L419.7 403.8L446.0 381.5L474.6 359.9L505.4 339.1L538.1 319.2L572.8 300.3L609.0 282.5L646.8 265.8L685.9 250.4L726.1 236.3L767.1 223.5L808.9 212.2L851.3 202.3L893.9 194.0L936.7 187.2L979.4 181.9L1021.8 178.3L1063.7 176.3L1105.0 175.9L1145.4 177.1L1184.8 180.0L1223.0 184.4L1259.9 190.4L1295.1 198.0L1328.7 207.0L1360.4 217.6L1390.2 229.5L1417.8 242.9L1443.2 257.5L1466.2 273.4L1486.8 290.5L1504.8 308.6L1520.2 327.8L1533.0 347.9L1543.0 368.9L1550.2 390.7L1554.6 413.1L1556.2 436.0L1554.9 459.5L1550.8 483.3L1543.9 507.3L1534.1 531.5L1521.7 555.8L1506.5 580.0L1488.8 604.1L1468.4 627.8L1445.7 651.3L1420.5 674.2L1393.1 696.5L1363.6 718.2L1332.1 739.1L1298.7 759.1L1263.6 778.2L1226.9 796.2L1188.9 813.1L1149.7 828.7L1109.4 843.1L1068.3 856.1L1026.5 867.7L984.2 877.8L941.7 886.4L899.1 893.4L856.6 898.7L814.4 902.5L772.8 904.6L732.0 905.0L692.0 903.7L653.2 900.7L615.7 896.0L579.8 889.6L545.5 881.6L513.1 872.0L482.7 860.8L454.6 848.1L428.7 833.9L405.4 818.3L384.7 801.3L366.7 783.1L351.6 763.6L339.4 743.1L330.2 721.5L324.1 699.1L321.1 675.8L321.3 651.8L324.6 627.3L331.2 602.3L340.8 577.0L353.7 551.4L369.6 525.8L388.5 500.2L410.4 474.7L435.1 449.6L462.6 424.8L492.8 400.6L525.4 377.0L560.3 354.3L597.4 332.4L636.5 311.5L677.4 291.8L719.9 273.3L763.8 256.0L808.9 240.2L854.9 225.9L901.7 213.2L948.9 202.0L996.4 192.6L1043.9 184.9L1091.1 179.0L1137.9 174.9L1183.9 172.6L1229.0 172.2L1272.9 173.7L1315.3 176.9L1356.1 182.1L1395.1 189.0L1431.9 197.6L1466.6 208.0L1498.7 220.1L1528.3 233.7L1555.0 248.9L1578.9 265.6L1599.7 283.5L1617.4 302.8L1631.8 323.1L1642.9 344.6Z" stroke="rgba(158, 134, 108, 0.22)" stroke-width="1.3" stroke-dasharray="6 12"/></svg>`,
    swiss_editorial: `<svg class="ad-bg-mobius" viewBox="0 0 1920 1080" fill="none"><path d="M0 0V1080M72 0V1080M144 0V1080M216 0V1080M288 0V1080M360 0V1080M432 0V1080M504 0V1080M576 0V1080M648 0V1080M720 0V1080M792 0V1080M864 0V1080M936 0V1080M1008 0V1080M1080 0V1080M1152 0V1080M1224 0V1080M1296 0V1080M1368 0V1080M1440 0V1080M1512 0V1080M1584 0V1080M1656 0V1080M1728 0V1080M1800 0V1080M1872 0V1080M0 0H1920M0 72H1920M0 144H1920M0 216H1920M0 288H1920M0 360H1920M0 432H1920M0 504H1920M0 576H1920M0 648H1920M0 720H1920M0 792H1920M0 864H1920M0 936H1920M0 1008H1920M0 1080H1920" stroke="rgba(120, 108, 92, 0.09)" stroke-width="1"/><path d="M733 48V1032M48 667H1872" stroke="rgba(180, 120, 92, 0.16)" stroke-width="1"/><g stroke="rgba(140,120,100,0.42)" stroke-width="1.4"><path d="M64 92H120M92 64V120M1800 92H1856M1828 64V120M64 988H120M92 960V1016M1800 988H1856M1828 960V1016"/></g><g stroke="rgba(205,86,50,0.52)" stroke-width="1.4"><circle cx="92" cy="92" r="5"/><circle cx="1828" cy="92" r="5"/><circle cx="92" cy="988" r="5"/><circle cx="1828" cy="988" r="5"/></g></svg>`,
    topo_contours: `<svg class="ad-bg-mobius" viewBox="0 0 1920 1080" fill="none"><path d="M124.8 0.0L128.4 4.8L131.1 9.8L132.7 14.8L133.3 19.9L132.8 24.9L131.3 29.7L128.9 34.3L125.6 38.4L121.6 42.2L116.9 45.5L111.8 48.4L106.3 50.8L100.6 52.7L94.8 54.2L89.0 55.4L83.3 56.3L77.9 56.9L72.7 57.4L67.9 57.8L63.4 58.2L59.3 58.7L55.6 59.2L52.2 59.9L49.0 60.7L46.2 61.7L43.5 62.8L40.9 64.1L38.5 65.4L36.0 66.9L33.6 68.3L31.1 69.7L28.6 70.9L25.9 72.1L23.3 73.0L20.5 73.7L17.7 74.1L14.8 74.3L12.0 74.2L9.1 73.9L6.3 73.4L3.5 72.8L0.8 72.0L-1.8 71.3L-4.4 70.7L-7.0 70.2L-9.6 69.8L-12.3 69.8L-15.0 70.1L-17.9 70.7L-21.0 71.6L-24.4 73.0L-28.1 74.6L-32.1 76.5L-36.5 78.7L-41.3 81.0" stroke="rgba(150,130,108,0.33)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M225.0 0.0L227.8 8.5L229.6 17.1L230.1 25.7L229.3 34.3L227.3 42.7L224.1 50.8L219.8 58.4L214.3 65.6L208.0 72.2L200.8 78.2L192.9 83.5L184.5 88.1L175.8 92.1L166.9 95.5L158.0 98.4L149.2 100.8L140.7 102.8L132.5 104.6L124.7 106.2L117.4 107.8L110.7 109.4L104.4 111.2L98.7 113.3L93.5 115.6L88.6 118.4L84.1 121.5L79.8 125.0L75.7 128.9L71.7 133.1L67.7 137.6L63.5 142.4L59.3 147.2L54.8 152.1L50.0 156.9L44.9 161.6L39.6 166.0L33.9 170.0L28.0 173.7L21.8 176.9L15.4 179.6L8.8 181.8L2.1 183.5L-4.7 184.6L-11.7 185.3L-18.6 185.5L-25.6 185.4L-32.5 184.9L-39.5 184.1L-46.4 183.1L-53.4 181.9L-60.4 180.5L-67.4 179.1L-74.5 177.6L-81.6 176.0L-88.8 174.3" stroke="rgba(150,130,108,0.30)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M313.0 0.0L314.4 11.7L314.7 23.4L313.9 35.1L311.9 46.7L308.6 58.0L304.2 68.9L298.6 79.4L291.9 89.4L284.3 98.7L275.7 107.4L266.5 115.3L256.7 122.6L246.4 129.1L235.9 135.0L225.3 140.3L214.8 145.1L204.4 149.4L194.4 153.5L184.7 157.3L175.5 161.1L166.9 165.0L158.7 169.0L151.1 173.4L144.0 178.1L137.2 183.3L130.8 189.0L124.7 195.2L118.6 201.9L112.6 209.1L106.6 216.7L100.3 224.7L93.7 232.9L86.8 241.1L79.4 249.4L71.6 257.4L63.2 265.1L54.4 272.4L45.0 279.0L35.2 284.9L24.9 290.0L14.3 294.2L3.4 297.4L-7.7 299.6L-18.9 300.8L-30.2 301.0L-41.4 300.2L-52.5 298.4L-63.5 295.9L-74.2 292.5L-84.7 288.5L-94.9 283.9L-104.9 278.8L-114.6 273.3L-124.0 267.4L-133.1 261.3" stroke="rgba(150,130,108,0.27)" stroke-width="1.8" stroke-dasharray="12 9"/><path d="M389.1 0.0L389.1 14.5L388.2 28.9L386.3 43.2L383.5 57.4L379.8 71.3L375.0 84.9L369.2 98.2L362.5 111.0L354.9 123.2L346.5 134.9L337.4 146.0L327.6 156.4L317.3 166.3L306.6 175.5L295.7 184.2L284.7 192.3L273.7 200.0L262.8 207.4L252.0 214.6L241.5 221.7L231.4 228.8L221.5 235.9L212.0 243.3L202.9 251.0L193.9 259.0L185.2 267.5L176.5 276.4L167.9 285.8L159.2 295.6L150.3 305.7L141.1 316.1L131.5 326.7L121.4 337.3L110.8 347.7L99.5 357.8L87.7 367.5L75.2 376.6L62.1 384.8L48.4 392.1L34.2 398.2L19.6 403.1L4.6 406.8L-10.5 409.0L-25.8 409.8L-41.0 409.1L-56.2 407.1L-71.0 403.7L-85.6 399.0L-99.7 393.1L-113.4 386.2L-126.5 378.4L-139.1 369.7L-151.1 360.4L-162.5 350.6L-173.5 340.4" stroke="rgba(150,130,108,0.24)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M457.9 0.0L456.8 17.0L455.2 33.9L453.1 50.7L450.3 67.4L446.9 83.9L442.8 100.3L438.0 116.5L432.3 132.3L425.9 147.9L418.8 163.0L410.9 177.8L402.3 192.1L393.1 206.0L383.3 219.3L373.0 232.2L362.2 244.7L351.2 256.7L339.8 268.3L328.3 279.6L316.7 290.7L305.0 301.6L293.3 312.3L281.6 323.1L269.8 333.9L258.1 344.8L246.3 355.8L234.4 367.0L222.3 378.3L210.0 389.8L197.4 401.4L184.4 413.0L170.9 424.6L157.0 436.0L142.4 447.1L127.3 457.7L111.6 467.7L95.2 476.9L78.3 485.1L60.8 492.2L42.8 498.1L24.4 502.6L5.8 505.6L-13.0 507.0L-31.9 506.9L-50.7 505.0L-69.2 501.6L-87.4 496.5L-105.1 490.0L-122.3 482.1L-138.8 472.9L-154.7 462.5L-169.8 451.2L-184.1 439.1L-197.7 426.4L-210.6 413.3" stroke="rgba(150,130,108,0.21)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M526.0 0.0L524.8 19.5L523.3 38.9L521.7 58.3L519.7 77.8L517.3 97.2L514.6 116.6L511.2 135.9L507.3 155.3L502.7 174.5L497.3 193.6L491.2 212.5L484.2 231.2L476.3 249.6L467.7 267.6L458.1 285.3L447.8 302.5L436.7 319.2L424.9 335.4L412.4 351.2L399.3 366.5L385.7 381.3L371.6 395.7L357.0 409.7L342.1 423.3L326.8 436.5L311.1 449.5L295.2 462.2L278.8 474.6L262.2 486.7L245.1 498.6L227.7 510.1L209.8 521.3L191.5 532.0L172.8 542.2L153.5 551.8L133.8 560.7L113.5 568.6L92.9 575.6L71.8 581.5L50.3 586.1L28.6 589.4L6.8 591.2L-15.2 591.6L-37.1 590.3L-58.9 587.4L-80.4 583.0L-101.5 576.9L-122.2 569.4L-142.2 560.4L-161.5 550.1L-180.1 538.6L-197.9 526.1L-214.9 512.7L-231.2 498.6L-246.6 484.0" stroke="rgba(150,130,108,0.18)" stroke-width="1.8" stroke-dasharray="12 9"/><path d="M601.0 0.0L600.3 22.3L599.6 44.6L598.8 67.0L597.9 89.5L596.9 112.1L595.5 134.9L593.6 157.9L591.2 181.0L588.2 204.2L584.3 227.5L579.5 250.8L573.7 274.0L566.7 297.0L558.7 319.7L549.4 342.1L538.9 364.0L527.2 385.3L514.3 406.0L500.2 426.0L485.1 445.2L468.9 463.6L451.8 481.1L433.9 497.8L415.1 513.7L395.8 528.7L375.7 542.8L355.2 556.2L334.2 568.8L312.8 580.7L291.0 591.9L268.9 602.3L246.4 612.1L223.7 621.2L200.6 629.6L177.3 637.3L153.7 644.1L129.8 650.1L105.7 655.2L81.4 659.4L56.9 662.4L32.3 664.4L7.6 665.1L-17.1 664.5L-41.7 662.6L-66.1 659.4L-90.3 654.7L-114.2 648.7L-137.6 641.3L-160.5 632.6L-182.8 622.6L-204.5 611.5L-225.5 599.3L-245.7 586.1L-265.3 572.2L-284.1 557.6" stroke="rgba(150,130,108,0.15)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M688.2 0.0L688.3 25.6L688.4 51.2L688.5 77.0L688.4 103.0L688.1 129.2L687.4 155.7L686.3 182.5L684.5 209.5L681.9 236.7L678.4 264.1L673.9 291.6L668.1 319.0L660.9 346.3L652.4 373.3L642.3 399.9L630.6 425.9L617.4 451.3L602.6 475.8L586.3 499.3L568.5 521.8L549.3 543.1L528.8 563.1L507.1 581.9L484.4 599.4L460.8 615.5L436.4 630.4L411.3 644.0L385.7 656.4L359.6 667.6L333.2 677.7L306.6 686.8L279.8 695.0L252.8 702.3L225.8 708.7L198.7 714.3L171.6 719.2L144.4 723.3L117.2 726.7L90.0 729.4L62.8 731.2L35.6 732.2L8.4 732.4L-18.8 731.6L-45.9 729.9L-72.9 727.1L-99.8 723.2L-126.4 718.2L-152.8 712.1L-178.8 704.8L-204.5 696.4L-229.7 686.8L-254.4 676.1L-278.5 664.3L-302.1 651.6L-325.1 638.0" stroke="rgba(150,130,108,0.14)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1860.8 1080.0L1864.6 1077.9L1867.6 1076.1L1869.8 1074.4L1871.3 1072.7L1872.0 1071.0L1871.9 1069.1L1871.1 1067.0L1869.7 1064.6L1867.8 1061.9L1865.5 1058.8L1862.9 1055.3L1860.3 1051.5L1857.6 1047.3L1855.1 1042.9L1852.8 1038.2L1850.9 1033.3L1849.4 1028.4L1848.3 1023.4L1847.8 1018.5L1847.9 1013.8L1848.5 1009.3L1849.6 1005.1L1851.3 1001.2L1853.4 997.6L1855.9 994.4L1858.8 991.5L1861.9 989.0L1865.2 986.8L1868.8 984.9L1872.4 983.2L1876.1 981.6L1879.8 980.3L1883.6 978.9L1887.4 977.7L1891.2 976.4L1895.0 975.1L1898.8 973.8L1902.7 972.5L1906.6 971.3L1910.6 970.1L1914.6 969.0L1918.7 968.1L1922.9 967.4L1927.1 967.0L1931.3 967.1L1935.5 967.6L1939.6 968.6L1943.6 970.2L1947.3 972.3L1950.8 975.1L1954.0 978.5L1956.7 982.4L1959.1 986.8L1960.9 991.8L1962.3 997.0" stroke="rgba(150,130,108,0.33)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1777.0 1080.0L1780.1 1074.8L1782.6 1069.8L1784.4 1064.8L1785.4 1059.9L1785.7 1054.8L1785.2 1049.5L1784.1 1043.9L1782.5 1037.9L1780.3 1031.5L1777.8 1024.6L1775.2 1017.3L1772.4 1009.5L1769.8 1001.3L1767.5 992.7L1765.6 983.9L1764.3 974.8L1763.6 965.7L1763.6 956.5L1764.5 947.6L1766.3 938.9L1769.0 930.7L1772.5 923.0L1776.9 915.8L1782.1 909.4L1788.1 903.8L1794.6 898.9L1801.8 894.9L1809.3 891.6L1817.2 889.1L1825.3 887.4L1833.5 886.3L1841.8 885.8L1850.1 885.8L1858.3 886.3L1866.3 887.0L1874.2 888.0L1881.9 889.1L1889.4 890.4L1896.8 891.7L1903.9 893.0L1911.0 894.2L1917.9 895.5L1924.7 896.8L1931.4 898.0L1938.1 899.4L1944.7 900.8L1951.3 902.4L1957.7 904.3L1964.1 906.4L1970.3 908.8L1976.3 911.5L1982.2 914.7L1987.8 918.2L1993.2 922.1L1998.2 926.4" stroke="rgba(150,130,108,0.30)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1681.0 1080.0L1682.8 1071.2L1684.3 1062.5L1685.3 1053.8L1685.9 1045.0L1686.1 1036.1L1685.8 1027.0L1685.1 1017.5L1684.1 1007.8L1682.8 997.6L1681.4 987.1L1679.9 976.1L1678.5 964.7L1677.5 952.9L1676.8 940.8L1676.7 928.5L1677.3 916.1L1678.8 903.7L1681.1 891.4L1684.5 879.4L1688.9 867.9L1694.3 856.9L1700.9 846.6L1708.4 837.2L1717.0 828.8L1726.4 821.4L1736.6 815.1L1747.6 810.0L1759.0 806.0L1770.9 803.1L1783.0 801.4L1795.3 800.6L1807.6 800.8L1819.8 801.8L1831.9 803.4L1843.7 805.6L1855.2 808.2L1866.3 811.0L1877.1 814.1L1887.5 817.1L1897.7 820.0L1907.5 822.8L1917.1 825.4L1926.5 827.8L1935.7 829.9L1944.9 831.7L1954.0 833.3L1963.2 834.8L1972.3 836.2L1981.5 837.5L1990.8 838.9L2000.1 840.4L2009.5 842.2L2018.9 844.2L2028.2 846.6L2037.5 849.5" stroke="rgba(150,130,108,0.27)" stroke-width="1.8" stroke-dasharray="12 9"/><path d="M1573.1 1080.0L1573.6 1067.1L1574.2 1054.3L1574.9 1041.4L1575.6 1028.5L1576.4 1015.5L1577.2 1002.3L1578.0 989.0L1578.8 975.6L1579.6 961.8L1580.7 947.9L1581.9 933.7L1583.4 919.3L1585.4 904.7L1587.9 889.9L1591.0 875.1L1594.8 860.4L1599.5 845.7L1605.1 831.4L1611.7 817.4L1619.3 804.0L1628.0 791.3L1637.7 779.4L1648.5 768.5L1660.2 758.6L1672.8 749.8L1686.3 742.4L1700.4 736.1L1715.1 731.2L1730.2 727.6L1745.6 725.2L1761.1 724.0L1776.7 723.9L1792.1 724.8L1807.3 726.4L1822.3 728.8L1836.9 731.6L1851.1 734.8L1864.9 738.2L1878.2 741.6L1891.2 744.9L1903.9 748.0L1916.2 750.8L1928.4 753.2L1940.4 755.2L1952.4 756.8L1964.4 758.0L1976.5 758.8L1988.8 759.4L2001.3 759.7L2014.0 760.0L2026.9 760.4L2040.1 760.9L2053.5 761.7L2067.0 762.9L2080.7 764.6" stroke="rgba(150,130,108,0.24)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1457.9 1080.0L1457.4 1062.8L1457.8 1045.6L1458.8 1028.4L1460.5 1011.2L1462.7 994.1L1465.5 977.1L1468.8 960.0L1472.6 943.1L1476.8 926.1L1481.5 909.3L1486.6 892.4L1492.1 875.7L1498.2 859.0L1504.8 842.4L1512.0 825.9L1519.8 809.7L1528.4 793.8L1537.8 778.2L1547.9 763.1L1558.9 748.6L1570.8 734.8L1583.5 721.7L1597.1 709.5L1611.5 698.4L1626.8 688.3L1642.7 679.3L1659.2 671.6L1676.2 665.1L1693.7 659.8L1711.4 655.8L1729.4 652.9L1747.4 651.2L1765.3 650.4L1783.1 650.5L1800.8 651.3L1818.1 652.8L1835.1 654.7L1851.7 656.9L1868.1 659.2L1884.1 661.5L1899.8 663.7L1915.3 665.7L1930.6 667.4L1945.9 668.7L1961.2 669.6L1976.5 670.2L1992.1 670.5L2007.9 670.5L2023.9 670.3L2040.4 670.1L2057.1 670.0L2074.2 670.2L2091.6 670.7L2109.3 671.8L2127.1 673.6" stroke="rgba(150,130,108,0.21)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1342.0 1080.0L1341.5 1058.5L1342.4 1037.0L1344.5 1015.6L1347.8 994.4L1352.3 973.4L1357.8 952.7L1364.3 932.2L1371.6 912.2L1379.8 892.4L1388.6 873.1L1398.0 854.1L1408.0 835.5L1418.5 817.2L1429.5 799.3L1441.0 781.7L1452.9 764.5L1465.4 747.7L1478.4 731.3L1491.9 715.4L1506.0 700.0L1520.6 685.1L1535.8 670.9L1551.7 657.4L1568.1 644.6L1585.2 632.7L1602.8 621.7L1620.9 611.7L1639.6 602.7L1658.6 594.8L1678.0 587.9L1697.7 582.0L1717.6 577.2L1737.6 573.3L1757.6 570.3L1777.6 568.2L1797.6 566.8L1817.4 566.0L1837.0 565.7L1856.5 565.8L1875.9 566.2L1895.1 566.7L1914.1 567.3L1933.2 567.9L1952.2 568.5L1971.3 568.9L1990.5 569.3L2009.8 569.6L2029.4 569.9L2049.3 570.3L2069.5 570.8L2090.0 571.6L2110.8 572.8L2131.9 574.6L2153.2 577.0L2174.6 580.3" stroke="rgba(150,130,108,0.18)" stroke-width="1.8" stroke-dasharray="12 9"/><path d="M1233.0 1080.0L1233.2 1054.5L1235.1 1029.1L1238.8 1003.8L1244.1 978.9L1251.0 954.4L1259.3 930.3L1268.9 906.9L1279.6 884.0L1291.4 861.8L1304.0 840.2L1317.4 819.2L1331.4 798.9L1345.9 779.2L1360.8 760.0L1376.0 741.3L1391.5 723.1L1407.3 705.3L1423.3 687.9L1439.6 670.9L1456.1 654.3L1473.0 638.0L1490.1 622.2L1507.6 606.8L1525.5 591.9L1543.9 577.6L1562.7 563.8L1582.0 550.7L1601.7 538.3L1622.0 526.8L1642.7 516.0L1663.9 506.2L1685.4 497.3L1707.4 489.4L1729.6 482.4L1752.1 476.4L1774.8 471.3L1797.6 467.1L1820.6 463.7L1843.6 461.1L1866.7 459.2L1889.8 457.9L1912.9 457.2L1936.0 456.9L1959.2 457.2L1982.4 457.8L2005.7 458.8L2029.1 460.2L2052.6 461.9L2076.3 464.1L2100.1 466.8L2124.0 470.0L2148.1 473.8L2172.3 478.3L2196.5 483.7L2220.6 490.0" stroke="rgba(150,130,108,0.15)" stroke-width="1.1" stroke-dasharray="12 9"/><path d="M1136.2 1080.0L1137.3 1050.9L1140.5 1022.0L1145.6 993.4L1152.6 965.2L1161.4 937.5L1171.8 910.5L1183.7 884.2L1197.0 858.7L1211.4 834.0L1226.7 810.1L1242.9 787.0L1259.8 764.7L1277.1 743.1L1294.8 722.2L1312.7 701.9L1330.8 682.0L1349.0 662.7L1367.3 643.6L1385.6 624.9L1404.0 606.4L1422.5 588.2L1441.2 570.1L1460.0 552.2L1479.2 534.5L1498.7 517.2L1518.6 500.1L1539.0 483.4L1560.0 467.2L1581.5 451.7L1603.7 436.8L1626.6 422.7L1650.1 409.5L1674.2 397.3L1698.9 386.2L1724.2 376.2L1750.0 367.4L1776.2 359.8L1802.8 353.5L1829.7 348.5L1856.8 344.6L1884.1 342.0L1911.6 340.5L1939.0 340.1L1966.5 340.8L1994.0 342.4L2021.4 345.0L2048.7 348.5L2076.0 352.9L2103.2 358.0L2130.2 364.0L2157.2 370.8L2184.0 378.4L2210.6 386.8L2237.0 396.2L2263.2 406.4" stroke="rgba(150,130,108,0.14)" stroke-width="1.1" stroke-dasharray="12 9"/></svg>`,
    orbital_arcs: `<svg class="ad-bg-mobius" viewBox="0 0 1920 1080" fill="none"><circle cx="960" cy="540" r="440" stroke="rgba(150,132,110,0.22)" stroke-width="1.3" stroke-dasharray="14 10"/><circle cx="960" cy="540" r="640" stroke="rgba(150,132,110,0.34)" stroke-width="2" stroke-dasharray="16 12"/><circle cx="960" cy="540" r="830" stroke="rgba(150,132,110,0.18)" stroke-width="1.2" stroke-dasharray="10 14"/><path d="M1584.0 540.0L1616.0 540.0M1570.5 703.6L1585.9 707.7M1507.3 856.0L1521.2 864.0M1401.2 981.2L1423.9 1003.9M1276.0 1087.3L1284.0 1101.2M1123.6 1150.5L1127.7 1165.9M960.0 1164.0L960.0 1196.0M796.4 1150.5L792.3 1165.9M644.0 1087.3L636.0 1101.2M518.8 981.2L496.1 1003.9M412.7 856.0L398.8 864.0M349.5 703.6L334.1 707.7M336.0 540.0L304.0 540.0M349.5 376.4L334.1 372.3M412.7 224.0L398.8 216.0M518.8 98.8L496.1 76.1M644.0 -7.3L636.0 -21.2M796.4 -70.5L792.3 -85.9M960.0 -84.0L960.0 -116.0M1123.6 -70.5L1127.7 -85.9M1276.0 -7.3L1284.0 -21.2M1401.2 98.8L1423.9 76.1M1507.3 224.0L1521.2 216.0M1570.5 376.4L1585.9 372.3" stroke="rgba(180,110,82,0.36)" stroke-width="1.8"/></svg>`,
  };

  class AIDailyDeckController {
    constructor() {
      this.ep = null;
      this.tl = null;
      this.stage = null;
      this.bentoCache = new Map();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
    }

    init(episodeData, options) {
      this.ep = episodeData || {};
      this.opts = options || {};
      this.tl = this._buildTimeline(this.ep);

      const stage = document.getElementById("ad-stage") || document.body;
      this.stage = stage;
      stage.innerHTML = "";
      stage.classList.add("ad-stage");

      // Faint dashed geometric arcs background matching 1:1 AI Daily Studio ref_bento_4x2.png
      const bgSvg = BG_STYLES[this.ep.bgStyle] || BG_STYLES.topo_contours;
      stage.insertAdjacentHTML("beforeend", bgSvg);

      // Scene containers
      this.introLayer = document.createElement("div");
      this.bentoLayer = document.createElement("div");
      this.bentoPrevLayer = document.createElement("div");
      this.popupLayer = document.createElement("div");
      this.outroLayer = document.createElement("div");
      this.chromeLayer = document.createElement("div");
      this.mascotLayer = document.createElement("div");

      [
        this.introLayer,
        this.bentoPrevLayer,
        this.bentoLayer,
        this.popupLayer,
        this.outroLayer,
        this.chromeLayer,
        this.mascotLayer,
      ].forEach((el) => {
        el.style.cssText = "position:absolute;inset:0;pointer-events:none;";
        stage.appendChild(el);
      });

      this.introLayer.style.zIndex = "15";
      this.mascotLayer.style.zIndex = "42";
      this.chromeLayer.style.zIndex = "45";
      this.introCtrl = new global.LiquidGlassIntro(this.introLayer, this.ep, this.tl);
      this.popupCtrl = new global.EvidencePopup(this.popupLayer);
      this.leaderboardCtrl = new global.LeaderboardScene(this.outroLayer, this.ep);
      this.chromeCtrl = new global.DeckChrome(this.chromeLayer, this.ep, this.tl);
      this.mascotCtrl = new global.KelaodeMascotRig(this.mascotLayer, {
        basePath: this.opts.mascotBasePath || "../mascot_kit",
        presets: this.ep.mascotPresets || global.MASCOT_PRESETS || null,
        festival: this.ep.festival || "auto",
        dateStr: this.ep.date || "",
        size: 204,
        inlineAssets: this.ep.inlineMascotAssets || null,
      });

      this.bentoCache.clear();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
      this.seek(0);
      return this.tl;
    }

    _buildTimeline(ep) {
      if (ep.timeline && ep.timeline.segments && ep.timeline.totalMs) {
        return ep.timeline;
      }
      const segments = [];
      let cursor = 0;
      const introDur = ep.introDurationMs || 7200;
      segments.push({
        id: "intro",
        type: "intro",
        startMs: cursor,
        endMs: cursor + introDur,
        category: "预告",
        shortLabel: "预告",
        cues: ep.introCues || [
          { startMs: 250, endMs: 2800, text: `各位观众早上好，今天是${ep.todayLabel || "12月9日"}` },
          { startMs: 3000, endMs: introDur - 250, text: "欢迎收看本期 AI 资讯，接下来请看详细报道" },
        ],
      });
      cursor += introDur;

      (ep.news || []).forEach((n, idx) => {
        const dur = n.durationMs || 8500;
        const cues = n.cues || [{ startMs: 150, endMs: dur - 150, text: n.headline || "", cardIndex: 0 }];
        const inferredPopups = cues
          .filter((c) => c && c.popup && typeof c.popup === "object")
          .map((c) => ({
            startMs: (c.startMs || 0) + 120,
            endMs: Math.max((c.startMs || 0) + 700, (c.endMs || dur - 150) - 120),
            evidence: c.popup,
          }));
        segments.push({
          id: n.id || `news_${idx + 1}`,
          type: "news",
          newsIndex: idx,
          brand: n.brand || "",
          shortLabel: n.shortLabel || n.brand || `#${idx + 1}`,
          category: n.category || "要闻",
          mood: n.mood || "talk_nod",
          startMs: cursor,
          endMs: cursor + dur,
          cues,
          popups: (n.popups && n.popups.length)
            ? n.popups
            : (inferredPopups.length ? inferredPopups : (n.evidence ? [{ startMs: Math.round(dur * 0.38), endMs: dur - 450, evidence: n.evidence }] : [])),
        });
        cursor += dur;
      });

      const lbDur = ep.outroDurationMs || 6800;
      segments.push({
        id: "leaderboard",
        type: "leaderboard",
        startMs: cursor,
        endMs: cursor + lbDur,
        category: "模型榜",
        shortLabel: "模型榜",
        mood: "outro_bye",
        cues: ep.outroCues || [
          { startMs: 300, endMs: 3400, text: "最后看 Artificial Analysis 当日模型智能指数榜" },
          { startMs: 3600, endMs: lbDur - 300, text: "今天的资讯播送完了，喜欢的话点个赞关注一下，我们明天见" },
        ],
      });
      cursor += lbDur;
      return { totalMs: cursor, segments };
    }

    getDurationMs() {
      return this.tl ? this.tl.totalMs : 0;
    }

    _findSegment(tMs) {
      const segs = this.tl.segments;
      for (let i = 0; i < segs.length; i++) {
        if (tMs >= segs[i].startMs && tMs < segs[i].endMs) {
          return { seg: segs[i], idx: i };
        }
      }
      const last = segs[segs.length - 1];
      return { seg: last, idx: segs.length - 1 };
    }

    _getOrMountBento(container, newsIndex, cacheKey) {
      const item = (this.ep.news || [])[newsIndex];
      if (!item) return null;
      const key = `${cacheKey}:${newsIndex}`;
      let ctrl = this.bentoCache.get(key);
      if (!ctrl || (cacheKey === "main" && this.activeNewsIdx !== newsIndex) || (cacheKey === "prev" && this.activePrevIdx !== newsIndex)) {
        ctrl = new global.BentoScene(container, item);
        this.bentoCache.set(key, ctrl);
        if (cacheKey === "main") this.activeNewsIdx = newsIndex;
        if (cacheKey === "prev") this.activePrevIdx = newsIndex;
      }
      return ctrl;
    }

    seek(ms) {
      if (!this.tl) return;
      const tMs = S.clamp(ms, 0, this.tl.totalMs);
      const { seg, idx } = this._findSegment(tMs);
      const localMs = tMs - seg.startMs;

      this.introLayer.style.display = "none";
      this.bentoLayer.style.display = "none";
      this.bentoPrevLayer.style.display = "none";
      this.outroLayer.style.display = "none";

      let dimProgress = 0;
      let popupActive = false;

      if (seg.type === "intro") {
        this.introLayer.style.display = "block";
        const exitFade = localMs > (seg.endMs - seg.startMs - 340)
          ? 1 - S.smoothstep(seg.endMs - seg.startMs - 340, seg.endMs - seg.startMs, localMs)
          : 1;
        this.introLayer.style.opacity = exitFade.toFixed(3);
        this.introCtrl.render(localMs, seg.endMs - seg.startMs);
        this.popupCtrl.render(null, -1, 0);
      } else if (seg.type === "news") {
        this.bentoLayer.style.display = "block";
        const mainCtrl = this._getOrMountBento(this.bentoLayer, seg.newsIndex, "main");

        // Exact 1:1 AI Daily Studio transition: previous news dissolves out right-to-left with blur
        // while new headline + cards bloom in (NO horizontal 1920px slide!)
        const EXIT_TRANS_MS = 340;
        const prevSeg = idx > 0 ? this.tl.segments[idx - 1] : null;
        if (prevSeg && prevSeg.type === "news" && localMs < EXIT_TRANS_MS) {
          this.bentoPrevLayer.style.display = "block";
          const prevCtrl = this._getOrMountBento(this.bentoPrevLayer, prevSeg.newsIndex, "prev");
          if (prevCtrl && prevCtrl.renderExit) {
            prevCtrl.renderExit(localMs / EXIT_TRANS_MS);
          }
        }

        let activePop = null;
        for (const p of (seg.popups || [])) {
          if (localMs >= p.startMs && localMs <= p.endMs) {
            activePop = p;
            break;
          }
        }
        if (activePop) {
          popupActive = true;
          dimProgress = this.popupCtrl.render(activePop.evidence, localMs - activePop.startMs, activePop.endMs - activePop.startMs);
        } else {
          this.popupCtrl.render(null, -1, 0);
        }

        let activeCardIdx = -1;
        for (const c of (seg.cues || [])) {
          if (localMs >= c.startMs && localMs <= c.endMs && c.cardIndex != null) {
            activeCardIdx = c.cardIndex;
            break;
          }
        }
        if (mainCtrl) mainCtrl.render(localMs, activeCardIdx, dimProgress);
      } else if (seg.type === "leaderboard" || seg.type === "outro") {
        this.outroLayer.style.display = "block";
        this.leaderboardCtrl.render(localMs);
        this.popupCtrl.render(null, -1, 0);
      }

      let captionText = "";
      let captionOpacity = 0;
      let speaking = false;
      let cueMood = null;
      for (const c of (seg.cues || [])) {
        if (localMs >= c.startMs && localMs <= c.endMs) {
          captionText = c.text || "";
          speaking = true;
          if (c.mood) cueMood = c.mood;
          const fadeIn = S.smoothstep(c.startMs, c.startMs + 130, localMs);
          const fadeOut = 1 - S.smoothstep(c.endMs - 130, c.endMs, localMs);
          captionOpacity = Math.min(fadeIn, fadeOut);
          break;
        }
      }

      // Smart default per-phase mood fallback if cue didn't override
      const defaultMood = seg.type === "intro"
        ? (localMs < 2400 ? "wave_hi" : "idle_tea")
        : (seg.type === "leaderboard" || seg.type === "outro")
          ? (localMs < 3200 ? "proud_smug" : "outro_bye")
          : (seg.mood || "talk_nod");

      this.chromeCtrl.render(tMs, seg, captionText, captionOpacity);
      this.mascotCtrl.render(tMs, {
        mood: cueMood || defaultMood,
        speaking,
        popupActive,
        sceneType: seg.type,
        sceneElapsedMs: localMs,
        dateStr: this.ep.date || "",
        festival: this.ep.festival || "auto",
      });
    }
  }

  global.AIDailyDeck = new AIDailyDeckController();
})(typeof window !== "undefined" ? window : globalThis);
