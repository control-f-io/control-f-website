// Control-F · Rise and Fall / 02-Power-curve.html — interactive curve and material.
(() => {
'use strict';

const settings = {
  "seconds": 10,
  "fps": 60,
  "high": 90.0,
  "low": 14.0,
  "noise": 0.95,
  "strength": 1.0,
  "width": 0.094,
  "upperSpread": 0.00485,
  "lowerSpread": 0.00319,
  "interaction": {
    "travelSeconds": 3.6,
    "pulseWidth": 0.032,
    "strength": 1.0,
    "afterglowSeconds": 0.48,
    "pullWidth": 0.09,
    "maxPull": 0.55,
    "waveSpeed": 0.36,
    "rippleStrength": 0.16,
    "settleSeconds": 2.2
  },
  "heights": [
    1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 1.0, 1.0, 1.0, 1.0, 0.9992629, 0.9968059, 0.9904177, 0.9722359, 0.9135135,
    0.8353808, 0.7366093, 0.6324324, 0.5339066, 0.4437346, 0.3626536, 0.2909091, 0.2280098, 0.1746929, 0.1287469,
    0.0909091, 0.0601966, 0.034398, 0.0144963, -0.0,
  ],
  "palette": {
    "CF-Grau": "#CFCFCF",
    "Schwarz": "#000000",
    "Glas": "#C5EBE2",
    "Sky": "#72B0E2",
    "Violett": "#7E7FE1",
    "Weiß": "#FFFFFF",
    "Lime": "#E1FF00",
  },
  "bends": [
    0.94183332, 0.92021263, 0.89944226, 0.87411737, 0.83682472, 0.78051424, 0.6931144, 0.62009227, 0.54040515, 0.46898115,
    0.37053442, 0.30704653, 0.28665587, 0.28286499, 0.28396872, 0.28697023, 0.29183334, 0.30733439, 0.32810086, 0.33419475,
    0.33346274, 0.33040997, 0.32805181, 0.32848975, 0.33367646, 0.35155028, 0.37962073, 0.40609908, 0.44822153, 0.48847759,
    0.52948558, 0.56676489, 0.59383333, 0.6344353, 0.64828944, 0.65205383, 0.65116584, 0.64550793, 0.6262396, 0.60519582,
    0.57844305, 0.54162842, 0.50470555, 0.47202578, 0.46214938, 0.46036536, 0.46173674, 0.46735406, 0.48016661, 0.49444264,
    0.52132654, 0.56894767, 0.63725126, 0.6682874, 0.67760682, 0.67821705, 0.67737567, 0.67528373, 0.67076433, 0.66149664,
    0.64053929, 0.60757339, 0.58341128, 0.55531412, 0.52116668, 0.47928047, 0.42152256, 0.36638209, 0.27690831, 0.24175061,
    0.23102447, 0.23026425, 0.23100674, 0.23295078, 0.23744696, 0.24763441, 0.27173436, 0.30438489, 0.33025128, 0.35104823,
    0.36449999, 0.38060844, 0.38785282, 0.3896229, 0.38907504, 0.38588262, 0.37988397, 0.37451392, 0.36839825, 0.36066949,
    0.35188773, 0.34127817, 0.32857651, 0.31685272, 0.30208141, 0.29151222, 0.28549999, 0.28119433, 0.27850965, 0.27752793,
    0.27897453, 0.28714162, 0.31442776, 0.34263536, 0.36939025, 0.40187237, 0.4312284, 0.46045488, 0.48881012, 0.51497138,
    0.54128766, 0.56475616, 0.58416665, 0.60048127, 0.61453694, 0.62832135, 0.6424005, 0.6560542, 0.67010516, 0.68587053,
    0.70537454, 0.72046185, 0.73291421, 0.74692726, 0.75142729, 0.75213569, 0.75080007, 0.74590003, 0.73616666, 0.72355634,
    0.69899589, 0.64953059, 0.61458737, 0.57711512, 0.53949708, 0.50458866, 0.47073644, 0.43819821, 0.3858192, 0.33997554,
    0.32580623, 0.32320166, 0.32459158, 0.32932103, 0.33783308, 0.3492294, 0.37142405, 0.40918422, 0.43330202, 0.45664406,
    0.47861877, 0.50104296, 0.52556813, 0.54102975, 0.55335325, 0.56636888, 0.57050258, 0.57113522, 0.57009697, 0.56823784,
    0.56699997, 0.56684411, 0.56682992, 0.5667156, 0.56592715, 0.56445944, 0.56342995, 0.56367373, 0.56647462, 0.57398015,
    0.58235514, 0.59291565, 0.60907459, 0.62269187, 0.63418263, 0.64500546, 0.65533334, 0.67325914, 0.68325603, 0.6857726,
    0.68483764, 0.67921793, 0.66000366, 0.63167691, 0.58270186, 0.55803084, 0.54824913, 0.54236579, 0.53969711, 0.53926986,
    0.54305297, 0.55753386, 0.58949971, 0.62101364, 0.63491893, 0.63856643, 0.6380502, 0.6343509, 0.62146121, 0.60596663,
    0.58100653, 0.53085387, 0.49017248, 0.45783645, 0.42843866, 0.40234569, 0.37967435, 0.35880095, 0.33683333, 0.30902299,
    0.28052503, 0.26149574, 0.2384333, 0.22640119, 0.22307611, 0.22375622, 0.23096117, 0.25504142, 0.28659454, 0.30577219,
    0.32541114, 0.34469512, 0.36543489, 0.3850013, 0.40083313, 0.41731107, 0.42948109, 0.43706864, 0.44354671, 0.44838104,
    0.45019895, 0.45027041, 0.44975618, 0.44853872, 0.44655016, 0.44223845, 0.43827298, 0.43751341, 0.43803269, 0.43972141,
    0.44333333, 0.45005897, 0.46342027, 0.49384037, 0.51921582, 0.5507915, 0.59104657, 0.62956315, 0.67171586, 0.71553743,
    0.75682271, 0.800129, 0.83834743, 0.86967832, 0.89552915, 0.91844535, 0.9418335,
  ],
  "modes": [
    [20, 0.3742232, 3.05212665], [33, 0.27571824, 1.56913674], [48, 0.21938245, 4.52628851], [54, 0.20417325, 3.98739743], [60, 0.19146384, 5.85952091], [73, 0.16987602, 0.24834387], [102, 0.13852014, 5.2470274], [109, 0.13302365, 3.12021136], [110, 0.13228466, 2.75298572], [130, 0.11946855, 3.04474044],
    [157, 0.10647809, 0.84827775], [176, 0.09931076, 0.46232343], [191, 0.09447756, 4.62168455], [212, 0.08865315, 4.21090794], [238, 0.08261275, 2.50658107],
  ],
  "profiles": {
    "sky": {
      "stops": [[0.0, 0.06915283, 0.00935364, 0.00985718, 0.20751953, 0.00768661, 0.00036502], [0.52999997, 0.12133789, 0.01200867, 0.00642014, 0.41943359, 0.0112915, 0.00114346], [1.0, 0.11877441, 0.04519653, 0.00624084, 0.52978516, 0.00439835, 0.00344467]],
      "radius": 1.0,
      "on": 0.0,
      "wake": 0.0,
    },
    "leading": {
      "stops": [[0.0, 0.07678223, 0.03579712, 0.00033069, 0.3671875, 0.0, 0.00888824], [0.14, 0.11877441, 0.04519653, 0.00624084, 0.52978516, 0.00439835, 0.00344467], [0.34, 0.01143646, 9.6e-06, 0.0, 0.97265625, 0.00014889, 0.00801849], [0.52999997, 0.03244019, 0.01014709, 0.50390625, 0.4375, 0.00269127, 0.0], [0.68000001, 0.00276184, 0.02667236, 0.95263672, 0.00640106, 0.01139832, 0.0], [0.84500003, 0.02044678, 0.54394531, 0.27441406, 0.07580566, 0.00063896, 0.04418945], [1.0, 0.02433777, 0.90966797, 0.0, 0.013237, 0.00053787, 0.05072021]],
      "radius": [
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
        1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.9998852, 0.9997164, 0.99932468,
        0.99879885, 0.99801159, 0.99710387, 0.99584854, 0.99447995, 0.99273258, 0.99076128, 0.98855728, 0.98590016, 0.98297596,
        0.97974408, 0.97604805, 0.97194272, 0.9674449, 0.96252608, 0.9571659, 0.95135522, 0.94509876, 0.93840337, 0.93133283,
        0.92393786, 0.91628325, 0.90844595, 0.90051013, 0.89256263, 0.88468665, 0.87695658, 0.86943465, 0.86216795, 0.85518813,
        0.84851134, 0.84214079, 0.83606833, 0.83034444, 0.82497764, 0.81987351, 0.81500018,
      ],
      "on": [
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.00041463, 0.00102439, 0.00163415,
        0.00320076, 0.00510539, 0.00701002, 0.0102896, 0.01358884, 0.01750853, 0.0223106, 0.02713181, 0.03355382, 0.03997582,
        0.04775064, 0.0559187, 0.06539176, 0.07544085, 0.08703008, 0.09910355, 0.11328177, 0.12824507, 0.144823, 0.16331558,
        0.18330157, 0.20510639, 0.22958933, 0.25646144, 0.2859427, 0.31832033, 0.35380435, 0.39247236, 0.43464667, 0.47937945,
        0.52573514, 0.57210368, 0.61626828, 0.65622526, 0.69025838, 0.7180481, 0.73999965,
      ],
      "wake": [
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.00028571, 0.00117855, 0.00340889, 0.00658355,
        0.0113378, 0.01772361, 0.0255255, 0.03493074, 0.04611295, 0.05947326, 0.07473163, 0.09190837, 0.11096434, 0.13176799,
        0.15408812, 0.17759636, 0.20189437, 0.2264747, 0.25083795, 0.27455485, 0.2972661, 0.31870088, 0.33868253, 0.35712484,
        0.37400162, 0.3889969, 0.40245733, 0.41451937, 0.42533958, 0.43453008, 0.44241774, 0.44945976, 0.45501268, 0.45967177,
        0.46352395, 0.46612427, 0.46836486, 0.46922147, 0.46994266, 0.46933407, 0.46861026, 0.46645904, 0.46408725, 0.46022606,
        0.4558017, 0.45024452, 0.44346058, 0.43585488, 0.42670685, 0.41625339, 0.40462929, 0.39170063, 0.37701994, 0.36093962,
        0.34351233, 0.32478195, 0.3048625, 0.28394154, 0.26227513, 0.24017394, 0.21798138, 0.19604541, 0.17469099, 0.15419613,
        0.13477507, 0.11670706, 0.10010561, 0.08492915, 0.07113659, 0.05864225, 0.0475994, 0.03814816, 0.02971665, 0.02236306,
        0.01656478, 0.01140263, 0.00752568, 0.00447073, 0.00221349, 0.00095914, 0.00023231, 0.00055966, 0.0013827, 0.00220574,
        0.00382748, 0.00639463, 0.00896177, 0.01235816, 0.01679878, 0.0212394, 0.02694155, 0.03339727, 0.03985338, 0.04847927,
        0.05710515, 0.06703443, 0.07799998, 0.08969453, 0.10318495, 0.11718563, 0.13340272, 0.15033944, 0.16950189, 0.19010329,
        0.21244723, 0.23754874, 0.26439458, 0.29387325, 0.32693511, 0.36308175, 0.40294114, 0.44718117, 0.49647206, 0.55142021,
        0.61278582, 0.68148547, 0.75618428, 0.83369619, 0.90627497, 0.96385032, 0.99999988,
      ],
    },
    "tail": {
      "stops": [[0.0, 0.12133789, 0.01200867, 0.00642014, 0.41943359, 0.0112915, 0.00114346], [0.155, 0.13171387, 0.05969238, 0.00437164, 0.40844727, 0.01519012, 0.00590515], [0.43000001, 0.1151123, 0.02810669, 0.00150013, 0.63476562, 0.0023365, 0.00098896], [0.64999998, 0.01143646, 9.6e-06, 0.0, 0.97265625, 0.00014889, 0.00801849], [0.82499999, 0.06365967, 0.01100922, 0.18701172, 0.72705078, 0.0055809, 0.0], [0.94999999, 0.00276184, 0.02667236, 0.95263672, 0.00640106, 0.01139832, 0.0], [1.0, 0.02656555, 0.72998047, 0.0456543, 0.09204102, 0.03479004, 0.03744507]],
      "radius": 1.0,
      "on": 0.0,
      "wake": [
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.00115678, 0.00409391, 0.00942002, 0.01747449, 0.0285942, 0.04310844, 0.0612169, 0.08313692,
        0.10888112, 0.13831283, 0.17110059, 0.20670861, 0.24464291, 0.28350061, 0.32231641, 0.35995823, 0.39559701, 0.42874807,
        0.45904988, 0.48631901, 0.51052523, 0.53175956, 0.55020028, 0.56608152, 0.57966745, 0.59108293, 0.59986943, 0.60703504,
        0.61284363, 0.61632723, 0.61865497, 0.61977613, 0.61873549, 0.61484641, 0.60758358, 0.59644371, 0.58085024, 0.55936795,
        0.53125519, 0.49480364, 0.44721356, 0.38361776, 0.29568285, 0.16314073, 4.32e-06,
      ],
    },
    "ridge": {
      "stops": [[0.0, 0.00276184, 0.02667236, 0.95263672, 0.00640106, 0.01139832, 0.0], [0.34, 0.00276184, 0.02667236, 0.95263672, 0.00640106, 0.01139832, 0.0], [0.70499998, 0.02656555, 0.72998047, 0.0456543, 0.09204102, 0.03479004, 0.03744507], [1.0, 0.02433777, 0.90966797, 0.0, 0.013237, 0.00053787, 0.05072021]],
      "radius": [
        0.08, 0.08218697, 0.08437395, 0.08656092, 0.0887205, 0.09087093, 0.09302136, 0.09515223, 0.09726848, 0.09938473,
        0.10148637, 0.10357112, 0.10565588, 0.10772868, 0.10978493, 0.11184118, 0.11388648, 0.11591753, 0.1179486, 0.11996876,
        0.12197825, 0.12398773, 0.12598616, 0.127978, 0.12996982, 0.13195097, 0.13392934, 0.13590769, 0.13787705, 0.1398464,
        0.14181468, 0.1437797, 0.14574471, 0.14771003, 0.14967558, 0.15164115, 0.1536113, 0.15558243, 0.15755527, 0.15953706,
        0.16151887, 0.16350873, 0.16550641, 0.16750407, 0.16952008, 0.1715388, 0.17356391, 0.17560881, 0.1776537, 0.17971805,
        0.18179417, 0.18387038, 0.18598256, 0.18809476, 0.19022238, 0.19237533, 0.19452828, 0.19671494, 0.19891307, 0.20111616,
        0.2033636, 0.20561105, 0.20788175, 0.21018228, 0.21248282, 0.21482599, 0.21718305, 0.21954276, 0.22195944, 0.22437611,
        0.22681168, 0.2292906, 0.23176956, 0.23428252, 0.236826, 0.23936948, 0.2419602, 0.24457008, 0.24717996, 0.24984762,
        0.25252539, 0.25520316, 0.2579459, 0.26069266, 0.26343939, 0.26625443, 0.26907086, 0.2718873, 0.27479118, 0.27769864,
        0.28060609, 0.28353137, 0.28655329, 0.28957522, 0.29259714, 0.29567793, 0.29881573, 0.30195352, 0.3050921, 0.30834627,
        0.31160045, 0.31485459, 0.31818289, 0.32155281, 0.32492277, 0.32833812, 0.33182198, 0.33530581, 0.33881953, 0.34241402,
        0.34600851, 0.3496289, 0.35332912, 0.35702932, 0.36076051, 0.36455995, 0.36835945, 0.37220073, 0.37609115, 0.37998158,
        0.38392702, 0.38789845, 0.3918699, 0.39590776, 0.3999486, 0.40400544, 0.40810251, 0.41219962, 0.41632396, 0.42046285,
        0.42460299, 0.42876837, 0.43293378, 0.4371039, 0.44127977, 0.44545558, 0.44962639, 0.45379645, 0.45796025, 0.46210837,
        0.46625653, 0.47037917, 0.47448987, 0.47859794, 0.48265654, 0.48671517, 0.49074873, 0.49474186, 0.49873501, 0.50267643,
        0.50659209, 0.51050776, 0.51434499, 0.51817286, 0.52199584, 0.52572733, 0.52945882, 0.53317708, 0.53680527, 0.54043353,
        0.54404926, 0.54756898, 0.55108863, 0.55460835, 0.55801588, 0.56142342, 0.56483084, 0.5681501, 0.5714432, 0.5747363,
        0.57798094, 0.5811587, 0.58433646, 0.58751422, 0.5905844, 0.59364712, 0.59670985, 0.59973776, 0.60268652, 0.60563534,
        0.60858417, 0.61148703, 0.61434674, 0.61720645, 0.62000692, 0.62280029, 0.62557292, 0.62830067, 0.63102835, 0.6337052,
        0.63636827, 0.63901234, 0.64161217, 0.64421201, 0.64675915, 0.64929754, 0.65180945, 0.65428829, 0.65676367, 0.65918565,
        0.66160762, 0.66399133, 0.66635936, 0.66870809, 0.67102534, 0.67333937, 0.67560947, 0.67787963, 0.6801163, 0.6823433,
        0.68455106, 0.68673897, 0.68891954, 0.69107294, 0.6932264, 0.6953516, 0.69747519, 0.69958192, 0.70168036, 0.70377088,
        0.70584917, 0.7079258, 0.70998895, 0.71205205, 0.71410692, 0.71615982, 0.71820998, 0.72025752, 0.72230506, 0.72435206,
        0.72639906, 0.72844946, 0.73050064, 0.73255539, 0.73461521, 0.73667496, 0.7387476, 0.74082035, 0.74290204, 0.74499166,
        0.74708211, 0.74919236, 0.75130266, 0.753425, 0.75555938, 0.75769377, 0.75985301, 0.76201475, 0.76418459, 0.76637638,
        0.76856828, 0.77077889, 0.77300334, 0.7752279, 0.77748108, 0.77974057, 0.78200001,
      ],
      "on": 1.0,
      "wake": 1.0,
    },
    "silver": {
      "stops": [[0, 0.31518555, 0.01683044, 0.10906982, 0.09106445, 0.4453125, 0.0]],
      "radius": 1.0,
      "on": 0.0,
      "wake": 0.0,
    },
  },
};

// Blender's B-spline ramps interpolate six coverages. The Network material
// combines them before applying the light, wake, and display transform.
const clamp = t => Math.max(0, Math.min(1, t));
const mix = (a, b, t) => a + t * (b - a);
const bell = x => Math.exp(-x * x);
const tau = 2 * Math.PI;

function coverage(stops, x) {
  if (stops.length === 1) return stops[0].slice(1);
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++;
  const t = (x - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
  const u = 1 - t;
  const w = [u**3, 4 - 6*t*t + 3*t**3, 4 - 6*u*u + 3*u**3, t**3];
  const result = [0,0,0,0,0,0];
  for (let j = 0; j < 4; j++) {
    const stop = stops[Math.max(0, Math.min(stops.length - 1, i + j - 1))];
    for (let k = 0; k < 6; k++) result[k] += w[j] * stop[k + 1] / 6;
  }
  return result;
}

function colorProfiles(gl, hex, ramps) {
  const palette = {};
  for (const [name, rgb] of Object.entries(hex)) {
    palette[name] = [1,3,5].map(i=>{
      const c = parseInt(rgb.slice(i,i+2),16)/255;
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    });
  }
  const dark = palette.Schwarz.map(c => c**(1/2.2));
  const inks = ['CF-Grau','Glas','Sky','Violett','CF-Grau','Weiß']
    .map(name => palette[name].map((c,i) => c**(1/2.2)-dark[i]));
  const table = new Float32Array(ramps.length * 257 * 4);
  for (const [row, ramp] of ramps.entries()) {
    for (let i = 0; i <= 256; i++) {
      const value = x => Array.isArray(x) ? x[i] : x;
      const w = coverage(ramp.stops, i / 256);
      const r = value(ramp.radius)**2.7;
      for (let c = 0; c < 3; c++) {
        const base = clamp(inks.reduce((sum, ink, k) => sum + w[k]*ink[c], dark[c]))**2.2;
        const edge = mix(palette.Glas[c], base, clamp(2.1*r - .82));
        const core = mix(palette.Lime[c], edge, clamp(1.55*r - .04));
        const cool = mix(mix(base,palette.Schwarz[c],.25), palette.Sky[c], .52*value(ramp.wake));
        table[(row*257 + i)*4 + c] = mix(cool, core, value(ramp.on));
      }
    }
  }
  // Build a small linear-light color table at startup. The animated surfaces
  // themselves are evaluated by the shaders on every frame.
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 257, ramps.length, 0, gl.RGBA, gl.FLOAT, table);
}

const displayShader = `
uniform highp sampler2D profiles;
out vec4 color;
vec3 profile(float row, float x) {
  vec2 uv = vec2(clamp(x,0.,1.)*256.+.5, row+.5) / vec2(textureSize(profiles,0));
  return texture(profiles,uv).rgb;
}
vec4 display(vec3 light) {
  vec3 rgb = mix(12.92*light, 1.055*pow(light,vec3(1./2.4))-.055, step(.0031308,light));
  // Fixed sub-level dither keeps slow gradients smooth without temporal shimmer.
  float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  return vec4(rgb + (noise-.5)*(.9/255.),1.);
}`;

// Shape-preserving cubic through the 45 control points. The tangent is zero
// where two slopes disagree, keeping the plateau flat up to the shoulder.
function profileHeight(values, x) {
  const last = values.length - 1;
  const j = Math.min(last-1,Math.floor(x*last)), t = x*last-j;
  const a = values[Math.max(0,j-1)], b = values[j];
  const c = values[j+1], d = values[Math.min(last,j+2)];
  const tangent = (l,r) => l*r > 0 ? 2*l*r/(l+r) : 0;
  const left = tangent(b-a,c-b), right = j === last-1 ? c-b : tangent(c-b,d-c);
  return b + (c-b)*t*t*(3-2*t) + t*(1-t)*((1-t)*left-t*right);
}

// The profile spans 960 design units. The moving fluctuations repeat every
// 600 units. One period sampled at 44 steps/unit hits every vertex and tick.
function fluctuations({bends,modes}) {
  const length = 600*44;
  const wave = new Float32Array(length*4);
  for (let i = 0; i < length; i++) {
    const u = i/length;
    const s = (u+1-228/960)%1 * 256;
    const k = Math.floor(s);
    wave[4*i] = (mix(bends[k],bends[k+1],s-k)-.5)*60;
    for (let j = 0; j < modes.length; j++) {
      const [frequency,amplitude,phase] = modes[j];
      const band = j<4 ? 1 : j<10 ? 2 : 3;
      wave[4*i+band] += amplitude*Math.sin(tau*frequency*u+phase);
    }
  }
  return wave;
}

// Each cross-section carries its position and spread, four bands of motion,
// and the local intensities of the hot crest and the cool afterglow.
const stride = 10;

function curveInteraction(canvas, {seconds, interaction}, rest, columns) {
  const {travelSeconds, pulseWidth, strength, afterglowSeconds,
         pullWidth, maxPull, waveSpeed, settleSeconds, rippleStrength} = interaction;
  const n = rest.length;
  const limit = 540*Math.max(0,maxPull);
  const ripples = clamp(rippleStrength);
  const pulseTime = Math.max(.001,travelSeconds*pulseWidth);
  const tailTime = 3*Math.max(pulseTime,afterglowSeconds);
  const arc = new Float32Array(n);
  const travel = new Float32Array(n);
  const bend = new Float32Array(n);
  const free = new Float32Array(n);
  const releases = new Set();
  let grip, previousPhase = 0;

  // Light travels faster downhill. Measure along the smooth profile so the
  // moving fluctuations don't change its speed.
  const dx = 1/(n-1);
  for (let i = 1; i < n; i++) {
    const dy = (rest[i]-rest[i-1])/960;
    const ds = Math.hypot(dx,dy);
    const speed = 1 + Math.max(0,dy/dx) + Math.max(0,rest[i]-rest[0])/640;
    arc[i] = arc[i-1]+ds;
    travel[i] = travel[i-1]+ds/speed;
  }
  const duration = travel[n-1];
  for (let i = 0; i < n; i++) travel[i] *= travelSeconds/duration;

  function center(i) {
    const k = stride*i;
    return columns[k+1]+columns[k+4]+columns[k+5]+columns[k+6]+columns[k+7];
  }

  // Use the canvas bounds, including the parts cropped on narrow screens.
  // Grabbing the glow keeps the initial offset to the moving line.
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return {i:Math.round((n-1)*clamp((e.clientX-box.left)/box.width)),
            y:540*(e.clientY-box.top)/box.height};
  }
  function pull() {
    if (!grip.dragging) return 0;
    const target = 540*clamp(grip.target/540);
    return Math.max(-limit,Math.min(limit,target-free[grip.i]));
  }
  function move(e) {
    if (!grip.dragging && Math.hypot(e.clientX-grip.x,e.clientY-grip.y)<3) return;
    const p = point(e);
    grip.dragging = true;
    grip.i = p.i;
    grip.target = p.y+grip.offset;
  }
  function release(e) {
    if (grip?.id !== e.pointerId) return;
    if (e.type==='pointerup') move(e);
    if (grip.dragging || e.type==='pointerup') releases.add({i:grip.i, pull:pull(), age:0});
    grip = null;
  }
  canvas.onpointerdown = e=>{
    if (grip || e.button!==0) return;
    const {i,y} = point(e);
    canvas.setPointerCapture(e.pointerId);
    grip = {id:e.pointerId, i, x:e.clientX, y:e.clientY, offset:center(i)-y, dragging:false};
  };
  canvas.onpointermove = e=>{
    if (grip?.id !== e.pointerId) return;
    if (e.pointerType==='mouse' && !(e.buttons&1)) return release(e);
    move(e);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;

  function excite(origin, displacement, age) {
    const tension = limit ? Math.abs(displacement)/limit : 0;
    const speed = 1+.55*tension;
    const width = pulseTime*(1+.35*tension);
    const power = strength*(.8+.9*tension);
    const reach = Math.max(.001,pullWidth)*(1+.3*tension);
    const progress = clamp(age/Math.max(.001,settleSeconds));
    // Most of the bend settles in place. A small part travels out to each
    // side. Their sum at release is the held shape, with no centre overshoot.
    const settling = displacement!==0 && progress<1;
    const lift = (1-ripples)*(1+5*progress)*(1-progress)**5;
    const side = .5*ripples*(1+3*progress)*(1-progress)**3;
    const distance = age*waveSpeed;
    const echo = strength*tension*2.4*side*(1-bell(progress/.115));
    for (let i = 0; i < n; i++) {
      const k = i*stride;
      if (settling) {
        const x = arc[i]-arc[origin];
        const waves = bell((x-distance)/reach)+bell((x+distance)/reach);
        bend[i] += displacement*(lift*bell(x/reach)+side*waves);
        columns[k+8] += echo*waves;
      }
      // Restrict the afterglow to the part the pulse has crossed.
      const from = travel[i]-travel[origin];
      const t = age-from/speed;
      if (from < -3*width || t < -3*width || t > tailTime) continue;
      const heat = bell(t*speed/width);
      columns[k+8] += power*heat;
      if (afterglowSeconds>0) {
        const wake = t<0 ? heat : bell(t/afterglowSeconds)*bell(Math.min(0,from)/width);
        columns[k+9] += power*wake;
      }
    }
  }

  return phase=>{
    const dt = (phase-previousPhase+(phase<previousPhase ? 1 : 0))*seconds;
    previousPhase = phase;
    bend.fill(0);
    for (const r of releases) {
      r.age += dt;
      const remaining = travelSeconds-travel[r.i]+tailTime;
      if (r.age>Math.max(remaining,settleSeconds)) releases.delete(r);
      else excite(r.i,r.pull,r.age);
    }
    for (let i = 0; i < n; i++) free[i] = center(i)+bend[i];
    if (grip) excite(grip.i,pull(),0);
    if (!grip && !releases.size) return;

    for (let i = 0; i < n; i++) {
      const k = i*stride;
      // Soften a large pull near the top and bottom of the frame.
      const y = center(i), room = Math.max(0,bend[i]<0 ? y : 540-y);
      let delta = bend[i];
      if (Math.abs(delta)>.8*room) {
        const excess = (Math.abs(delta)-.8*room)/Math.max(.001,.2*room);
        delta = Math.sign(delta)*room*(.8+.2*Math.tanh(excess));
      }
      columns[k+1] += delta;
      // Saturate overlapping pulses before widening the original diffusion.
      const heat = columns[k+8], wake = columns[k+9];
      if (heat+wake===0) continue;
      const spread = columns[k+3];
      columns[k+3] = mix(spread,Math.max(spread,920),1-Math.exp(-2*heat-.32*wake));
      columns[k+2] = Math.exp(-columns[k+3]/1000);
    }
  };
}

function createScene(gl) {
  const {profiles, heights, high, low, noise, strength, width: pulseWidth} = settings;
  colorProfiles(gl,settings.palette,[profiles.sky,profiles.leading,profiles.tail,profiles.ridge,profiles.silver]);
  const intervals = 44*64;
  const level = 64;
  const p = program(gl,`
    layout(location=0) in float offset;
    layout(location=1) in vec4 attenuation;
    layout(location=2) in vec4 start;
    layout(location=3) in vec4 startNoise;
    layout(location=4) in vec2 startLight;
    layout(location=5) in vec4 end;
    layout(location=6) in vec4 endNoise;
    layout(location=7) in vec2 endLight;
    out vec4 ribbon;
    void main() {
      bool right = (gl_VertexID & 1) == 1;
      vec4 shape = right ? end : start;
      vec4 motion = right ? endNoise : startNoise;
      float y = shape.y + offset*shape.z + dot(attenuation,motion);
      gl_Position = vec4(shape.x,1.-y/270.,0.,1.);
      ribbon = vec4(offset,shape.w,right ? endLight : startLight);
    }`, `
    in vec4 ribbon;
    uniform vec2 size;
    uniform vec2 diffusion;
    float sigmoid(float x) {return 1./(1.+exp(clamp(-x,-16.,16.)));}
    vec3 shade(float d, float s, float x, float y) {
      float air = max(-d,0.) / (.1+.69*exp(s*diffusion.x));
      float tail = max(d,0.) / (1.6+9.1*exp(s*diffusion.y));
      float glow = 1./(1.+pow(air,2.25));
      float under = exp(-pow(tail,1.2));
      vec3 upper = mix(profile(0.,y/540.),profile(1.,glow),1.-exp(-10.*glow));
      float join = sigmoid(d/.16);
      vec3 light = mix(upper,profile(2.,under),join);
      float reflection = .14*(y-d-407.+.155*x-.00007*x*x)*exp(-x/455.);
      float floorLight = .94*sigmoid((y-490.-reflection)/(11.6+.013*x));
      light = mix(light,profile(4.,0.),floorLight);
      float above = .21+.21*exp(s*.00554);
      float below = .31+.076*exp(s*.00632);
      float rim = exp(-pow(max(-d,0.)/above,2.4)-pow(max(d,0.)/below,.74));
      float hot = rim*(1.-.45*join)*(.69+.31*sigmoid((s-152.)/54.));
      return mix(light,profile(3.,sigmoid((s-654.)/75.)),hot);
    }
    void main() {
      vec2 pos = (1.-gl_FragCoord.xy/size)*vec2(960.,540.);
      float s = ribbon.y;
      float d = ribbon.x*exp(-s*.001);
      float w = .4*length(vec2(dFdx(d),dFdy(d)));
      vec3 light = shade(d,s,pos.x,pos.y);
      if (abs(d)<4.+2.*w) {
        light = .5*light+.25*(shade(d-w,s,pos.x,pos.y)+shade(d+w,s,pos.x,pos.y));
      }
      if (ribbon.z+ribbon.w>0.) {
        float heat = 1.-exp(-2.8*ribbon.z);
        float wake = 1.-exp(-2.7*ribbon.w);
        float halo = exp(-abs(d)/(d<0. ? 26. : 50.));
        light = mix(light,profile(1.,.68),.97*wake*halo);
        light = mix(light,profile(1.,1.),.82*heat*halo);
        float r = d/(6.+12.*min(ribbon.z,1.5));
        light = mix(light,profile(3.,0.),(1.-exp(-5.*ribbon.z))*exp(-r*r));
      }
      color = display(light);
    }`);
  const size = gl.getUniformLocation(p,'size');
  gl.uniform2f(gl.getUniformLocation(p,'diffusion'),settings.upperSpread,settings.lowerSpread);

  // Each instance joins a pair of adjacent columns with the same cross-section.
  // Cubic spacing puts the finest samples on the luminous centreline.
  const section = [];
  for (let j = -level; j <= level; j++) {
    const d = 1800*(j/level)**3;
    const k = d*.105*tau/(600*Math.SQRT2);
    const row = [d,bell(d/220),bell(k*39),bell(k*97),bell(k*196)];
    section.push(...row,...row);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(section),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,1,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,4,gl.FLOAT,false,20,4);

  const columns = new Float32Array((intervals+1)*stride);
  const wave = fluctuations(settings);
  const step = 960*44/intervals;
  const rest = new Float32Array(intervals+1);
  const falloff = new Float32Array(intervals+1);
  const background = new Float32Array(intervals+1);
  for (let i = 0; i <= intervals; i++) {
    const u = i/intervals;
    columns[stride*i] = 2*u-1;
    rest[i] = 5.4*(100-mix(low,high,profileHeight(heights,u)));
    background[i] = 846-704*u+191*bell((u-.749)/.14);
    falloff[i] = noise*Math.exp(-.96*u);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,columns.byteLength,gl.DYNAMIC_DRAW);
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j < 3; j++) {
      const loc = 2+3*side+j;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,j===2?2:4,gl.FLOAT,false,4*stride,side*4*stride+j*16);
      gl.vertexAttribDivisor(loc,1);
    }
  }
  const interact = curveInteraction(gl.canvas,settings,rest,columns);
  return (phase, width, height) => {
    const shift = Math.round(phase*wave.length/4);
    for (let i = 0; i <= intervals; i++) {
      const u = i/intervals;
      const age = (u-1.28*phase+.48+1.28)%1.28-.64;
      const pulse = strength*bell((age<0 ? .6*age : age)/pulseWidth);
      const spread = mix(background[i],960-166*u,pulse);
      const j = stride*i;
      columns[j+1] = rest[i];
      columns[j+2] = Math.exp(-spread/1000);
      columns[j+3] = spread;
      const k = (4*(step*i-shift)+wave.length)%wave.length;
      for (let b = 0; b < 4; b++) columns[j+4+b] = wave[k+b]*falloff[i];
      columns[j+8] = columns[j+9] = 0;
    }
    interact(phase);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,columns);
    gl.viewport(0,0,width,height);
    gl.uniform2f(size,width,height);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,section.length/5,intervals);
  };
}

function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,displayShader+fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  gl.uniform1i(gl.getUniformLocation(p,'profiles'),0);
  return p;
}

// Run the HTML export's full loop for as long as the dialog is open.
function playCurve(container, signal) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(devicePixelRatio, 2, 1920 / container.clientWidth, 1200 / container.clientHeight);
  canvas.width = Math.round(container.clientWidth * scale);
  canvas.height = Math.round(container.clientHeight * scale);
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false});
  if (!gl) return;
  const draw = createScene(gl);
  const frames = settings.fps * settings.seconds;
  const start = performance.now();
  let request, lastFrame = -1;
  function paint(now) {
    const frame = Math.floor(Math.max(0, now - start) * settings.fps / 1000) % frames;
    if (frame !== lastFrame) {
      draw(frame / frames, canvas.width, canvas.height);
      lastFrame = frame;
    }
    request = requestAnimationFrame(paint);
  }
  function stop() {
    cancelAnimationFrame(request);
    canvas.remove();
  }
  signal.addEventListener('abort', stop, {once:true});
  canvas.addEventListener('webglcontextlost', stop, {once:true});
  paint(start);
  container.appendChild(canvas);
}

document.currentScript.playCurve = playCurve;
})();
