import type { ZonePolygonFeature } from "@/lib/geo";
import { KOTA_BANDUNG_BOUNDARY } from "@/lib/geo";
import type { ReportStatus } from "@/lib/upload-validation";

export interface RestrictedCorridor {
  id: string;
  title: string;
  restrictionType: "no_stop" | "no_parking" | "tow_zone";
  streetName: string;
  description: string;
  /** Geometri jalan sebenarnya (hasil ambil dari OpenStreetMap), satu atau lebih ruas [lng, lat]. */
  paths: [number, number][][];
}

export interface BandungLandmark {
  name: string;
  area: string;
  lat: number;
  lng: number;
}

export interface SignReportRecord {
  id: string;
  signType: "p_coret" | "s_coret" | "rawan_derek" | "jukir_liar";
  vehicleScope: "semua" | "motor" | "mobil";
  lat: number;
  lng: number;
  streetName: string;
  notes: string;
  photoUrl: string;
  status: ReportStatus;
  confirmationsCount: number;
  removalsCount: number;
  createdAt: string;
  /** Arah lalu lintas yang terkena larangan (derajat kompas); null bila tidak diisi. */
  headingDeg?: number | null;
  /** Jarak berlaku dari papan tambahan (m); null berarti baku 30 m. */
  extentM?: number | null;
  /** Jumlah yang ditagih jukir liar (rupiah); null bila tidak diisi. */
  amountCharged?: number | null;
}

/**
 * Approximate corridor-based polygons for Bandung's 3 parking zones:
 * - Pusat: Pajajaran/Babakan Siliwangi (N) - Karapitan/Cicaheum (E) - Peta (S) - Elang/Gardujati (W)
 * - Penyangga: Terminal Dago (N) - Bundaran Cibiru (E) - Soekarno-Hatta/Cibaduyut (S) - Cibeureum (W)
 * - Pinggiran: Outer Bandung municipal boundary
 */
export const BANDUNG_ZONES: ZonePolygonFeature[] = [
  {
    id: "pusat",
    name: "Zona Pusat Kota",
    coordinates: [
      [107.579, -6.901], // Pajajaran / Pasirkaliki Barat
      [107.614, -6.898], // Tamansari / Dago Bawah
      [107.641, -6.903], // Cicaheum / AH Nasution Barat
      [107.638, -6.929], // Karapitan / Gatot Subroto
      [107.613, -6.935], // Pelajar Pejuang / BKR
      [107.588, -6.934], // Jl. Peta / Lingkar Selatan
      [107.575, -6.921], // Elang / Gardujati / Sudirman
      [107.579, -6.901],
    ],
  },
  {
    id: "penyangga",
    name: "Zona Penyangga Kota",
    coordinates: [
      [107.562, -6.872], // Sukajadi / Setiabudi Bawah
      [107.624, -6.866], // Terminal Dago / Tubagus Ismail
      [107.675, -6.898], // Antapani / Arcamanik Barat
      [107.678, -6.949], // Buah Batu / Soekarno-Hatta Timur
      [107.596, -6.956], // Cibaduyut / Kopo Soekarno-Hatta
      [107.554, -6.927], // Cibeureum / Batas Cimahi
      [107.562, -6.872],
    ],
  },
  {
    id: "pinggiran",
    name: "Zona Pinggiran Kota",
    coordinates: KOTA_BANDUNG_BOUNDARY,
  },
];

export const BANDUNG_RESTRICTED_CORRIDORS: RestrictedCorridor[] = [
  {
    id: "res-asia-afrika",
    title: "Jl. Asia Afrika (rutin ditertibkan Dishub)",
    restrictionType: "tow_zone",
    streetName: "Jl. Asia Afrika",
    description:
      "Kawasan yang rutin ditertibkan Dishub dari parkir liar, termasuk parkir di trotoar dan di bawah rambu larangan. Daftar rambu resmi belum tersedia.",
    paths: [
      [
        [107.60646, -6.92105],
        [107.60644, -6.92105],
        [107.60593, -6.92099],
        [107.60507, -6.9209],
        [107.60427, -6.92081],
        [107.60423, -6.9208],
        [107.60411, -6.92079],
      ],
      [
        [107.6072, -6.92114],
        [107.60717, -6.92114],
        [107.60713, -6.92113],
      ],
      [
        [107.61202, -6.92172],
        [107.61182, -6.9217],
      ],
      [
        [107.6078, -6.92122],
        [107.60768, -6.92121],
        [107.60758, -6.92119],
        [107.60724, -6.92115],
        [107.6072, -6.92114],
      ],
      [
        [107.60946, -6.92141],
        [107.60928, -6.92139],
        [107.60907, -6.92137],
        [107.60889, -6.92135],
        [107.60879, -6.92133],
        [107.60827, -6.92128],
        [107.60805, -6.92125],
        [107.6078, -6.92122],
      ],
      [
        [107.6069, -6.92111],
        [107.60668, -6.92108],
        [107.60646, -6.92105],
      ],
      [
        [107.61492, -6.92208],
        [107.61449, -6.92202],
        [107.61433, -6.922],
        [107.61419, -6.92198],
        [107.61392, -6.92195],
        [107.61377, -6.92193],
      ],
      [
        [107.61377, -6.92193],
        [107.61312, -6.92185],
        [107.61305, -6.92184],
        [107.61284, -6.92182],
        [107.61273, -6.92181],
        [107.6127, -6.9218],
        [107.6125, -6.92178],
        [107.61241, -6.92177],
        [107.61212, -6.92174],
        [107.61202, -6.92172],
      ],
      [
        [107.60713, -6.92113],
        [107.60699, -6.92112],
        [107.6069, -6.92111],
      ],
      [
        [107.60753, -6.92127],
        [107.60749, -6.92126],
        [107.60731, -6.92123],
        [107.60726, -6.92121],
        [107.6072, -6.92114],
      ],
      [
        [107.60983, -6.92146],
        [107.6098, -6.92146],
        [107.60946, -6.92141],
      ],
      [
        [107.61182, -6.9217],
        [107.6115, -6.92166],
        [107.61142, -6.92165],
        [107.61124, -6.92163],
        [107.61102, -6.9216],
        [107.61084, -6.92158],
        [107.61063, -6.92156],
        [107.61043, -6.92153],
        [107.61021, -6.92151],
        [107.61015, -6.9215],
        [107.60998, -6.92148],
        [107.60994, -6.92148],
        [107.60983, -6.92146],
      ],
    ],
  },
  {
    id: "res-braga-panjang",
    title: "Jl. Braga (jalur sempit)",
    restrictionType: "no_stop",
    streetName: "Jl. Braga",
    description:
      "Jalur sempit dan padat; Dishub menyediakan kantong parkir alternatif di sekitar Braga. Daftar rambu resmi belum tersedia.",
    paths: [
      [
        [107.60997, -6.91972],
        [107.60994, -6.91958],
        [107.60963, -6.91858],
      ],
      [
        [107.609, -6.91508],
        [107.609, -6.91512],
        [107.609, -6.91515],
        [107.609, -6.91522],
      ],
      [
        [107.60997, -6.91972],
        [107.60999, -6.91981],
        [107.60999, -6.91985],
        [107.60998, -6.92],
        [107.60998, -6.92005],
        [107.60996, -6.92029],
        [107.60995, -6.92062],
        [107.60991, -6.9209],
        [107.60984, -6.92139],
        [107.60983, -6.92146],
      ],
      [
        [107.60902, -6.91636],
        [107.609, -6.91631],
        [107.60897, -6.91629],
        [107.60896, -6.91628],
        [107.60892, -6.91627],
        [107.60888, -6.91628],
      ],
      [
        [107.60899, -6.91594],
        [107.60896, -6.91603],
        [107.60897, -6.91611],
        [107.60896, -6.91615],
        [107.60896, -6.91618],
        [107.60895, -6.91621],
        [107.60893, -6.91625],
        [107.60888, -6.91628],
      ],
      [
        [107.60932, -6.91743],
        [107.6092, -6.91699],
        [107.60902, -6.91636],
      ],
      [
        [107.609, -6.91522],
        [107.609, -6.91527],
        [107.60899, -6.91594],
      ],
      [
        [107.60963, -6.91858],
        [107.60951, -6.91812],
        [107.60945, -6.9179],
      ],
      [
        [107.60945, -6.9179],
        [107.60943, -6.91784],
        [107.60941, -6.91775],
      ],
      [
        [107.60941, -6.91775],
        [107.60932, -6.91743],
      ],
    ],
  },
  {
    id: "res-pasupati-flyover",
    title: "Jalan layang Pasupati",
    restrictionType: "no_stop",
    streetName: "Jl. Layang Prof. Mochtar Kusumaatmadja",
    description:
      "Hindari berhenti atau parkir di jalan layang. Belum ada sumber resmi Kota Bandung yang dirujuk untuk ruas ini.",
    paths: [
      [
        [107.59405, -6.89875],
        [107.59466, -6.89936],
        [107.59495, -6.89961],
        [107.59507, -6.89971],
        [107.59529, -6.89985],
        [107.59544, -6.89995],
        [107.59557, -6.90002],
        [107.59565, -6.90006],
        [107.59574, -6.90009],
        [107.59586, -6.90013],
        [107.59603, -6.90018],
        [107.59617, -6.90022],
        [107.59628, -6.90023],
        [107.59641, -6.90024],
        [107.59658, -6.90025],
        [107.59687, -6.90026],
        [107.59719, -6.90027],
        [107.60134, -6.90025],
        [107.60157, -6.90025],
        [107.60231, -6.90025],
        [107.60368, -6.90027],
        [107.60396, -6.90027],
        [107.6043, -6.90022],
        [107.60456, -6.90013],
        [107.60476, -6.90005],
        [107.60495, -6.89997],
        [107.60548, -6.89968],
        [107.60611, -6.89935],
      ],
      [
        [107.61584, -6.89907],
        [107.61529, -6.89903],
        [107.61469, -6.89903],
        [107.61311, -6.89902],
        [107.61297, -6.89902],
        [107.61261, -6.89902],
        [107.61248, -6.89901],
        [107.61221, -6.89899],
        [107.61176, -6.89894],
        [107.61143, -6.89887],
        [107.61111, -6.89876],
        [107.6104, -6.89849],
        [107.61003, -6.89833],
        [107.60981, -6.89825],
        [107.60959, -6.8982],
        [107.60922, -6.89816],
        [107.60892, -6.89816],
        [107.60878, -6.89818],
        [107.60859, -6.8982],
        [107.6084, -6.89825],
        [107.60817, -6.89834],
        [107.60787, -6.89847],
        [107.6076, -6.89864],
      ],
      [
        [107.60581, -6.89962],
        [107.60538, -6.89992],
        [107.60508, -6.90008],
        [107.60469, -6.90024],
      ],
      [
        [107.60544, -6.89961],
        [107.60611, -6.89935],
      ],
      [
        [107.60472, -6.89997],
        [107.60512, -6.89977],
        [107.60544, -6.89961],
      ],
      [
        [107.60581, -6.89962],
        [107.60535, -6.89986],
        [107.605, -6.90004],
        [107.60458, -6.90022],
        [107.60432, -6.9003],
        [107.60397, -6.90035],
        [107.60369, -6.90036],
        [107.60332, -6.90035],
        [107.60232, -6.90032],
        [107.60146, -6.90032],
        [107.59946, -6.90031],
        [107.59754, -6.90034],
        [107.5972, -6.90034],
        [107.59675, -6.90035],
        [107.59655, -6.90034],
        [107.5964, -6.90033],
        [107.59626, -6.90031],
        [107.59612, -6.90029],
        [107.59601, -6.90026],
        [107.5959, -6.90023],
        [107.59579, -6.90019],
        [107.59568, -6.90015],
        [107.59555, -6.9001],
        [107.59546, -6.90005],
        [107.59536, -6.9],
        [107.59525, -6.89993],
        [107.5951, -6.89982],
        [107.59489, -6.89968],
        [107.5946, -6.89942],
        [107.59409, -6.89892],
        [107.59398, -6.89882],
      ],
      [
        [107.60611, -6.89935],
        [107.60673, -6.89901],
        [107.60755, -6.89851],
      ],
      [
        [107.6076, -6.89864],
        [107.60603, -6.8995],
        [107.60581, -6.89962],
      ],
      [
        [107.60755, -6.89851],
        [107.60765, -6.89847],
        [107.6079, -6.89834],
        [107.60806, -6.89828],
        [107.6082, -6.89821],
        [107.60842, -6.89815],
        [107.60866, -6.8981],
        [107.60892, -6.89807],
        [107.60913, -6.89807],
        [107.60935, -6.89808],
        [107.60958, -6.89811],
        [107.60985, -6.89817],
        [107.61005, -6.89824],
        [107.61114, -6.8987],
        [107.61145, -6.89881],
        [107.61178, -6.89888],
        [107.61222, -6.89893],
        [107.61248, -6.89894],
        [107.6126, -6.89895],
        [107.61296, -6.89895],
        [107.61311, -6.89895],
        [107.61471, -6.89895],
        [107.61528, -6.89895],
        [107.61585, -6.89899],
      ],
    ],
  },
];

/** Kosong: laporan rambu hanya berasal dari warga, tidak ada data contoh. */
export const INITIAL_COMMUNITY_REPORTS: SignReportRecord[] = [];

export const POPULAR_LANDMARKS: BandungLandmark[] = [
  {
    name: "Jalan Braga / Braga CityWalk",
    area: "Pusat Kota",
    lat: -6.9175,
    lng: 107.6095,
  },
  {
    name: "Alun-Alun Kota Bandung",
    area: "Pusat Kota",
    lat: -6.9218,
    lng: 107.6071,
  },
  {
    name: "Gedung Sate / Lapangan Gasibu",
    area: "Penyangga",
    lat: -6.9024,
    lng: 107.6188,
  },
  {
    name: "Cihampelas Walk (Ciwalk)",
    area: "Penyangga",
    lat: -6.8936,
    lng: 107.6052,
  },
  {
    name: "Paris Van Java (PVJ)",
    area: "Penyangga",
    lat: -6.8891,
    lng: 107.5959,
  },
  {
    name: "23 Paskal Shopping Center",
    area: "Pusat Kota",
    lat: -6.9154,
    lng: 107.5936,
  },
  {
    name: "Jl. Dipati Ukur (Unpad)",
    area: "Penyangga",
    lat: -6.8906,
    lng: 107.6156,
  },
  {
    name: "Trans Studio Mall Bandung",
    area: "Pusat Kota",
    lat: -6.9255,
    lng: 107.6365,
  },
  {
    name: "Summarecon Mall Gedebage",
    area: "Pinggiran",
    lat: -6.9551,
    lng: 107.6975,
  },
  // Koordinat dari OpenStreetMap; zona dihitung dari data zona aplikasi.
  {
    name: "Bandara Husein Sastranegara",
    area: "Pusat Kota",
    lat: -6.899517,
    lng: 107.576048,
  },
  {
    name: "Stasiun Bandung",
    area: "Pusat Kota",
    lat: -6.914258,
    lng: 107.602124,
  },
  {
    name: "Stasiun Kiaracondong",
    area: "Penyangga",
    lat: -6.924079,
    lng: 107.645059,
  },
  {
    name: "Terminal Leuwipanjang",
    area: "Penyangga",
    lat: -6.94599,
    lng: 107.593203,
  },
  {
    name: "Terminal Cicaheum",
    area: "Penyangga",
    lat: -6.902307,
    lng: 107.656605,
  },
  {
    name: "RSUP Dr. Hasan Sadikin (RSHS)",
    area: "Penyangga",
    lat: -6.897984,
    lng: 107.598376,
  },
  {
    name: "Bandung Indah Plaza (BIP)",
    area: "Penyangga",
    lat: -6.908338,
    lng: 107.611255,
  },
  {
    name: "Institut Teknologi Bandung (ITB)",
    area: "Penyangga",
    lat: -6.890449,
    lng: 107.610314,
  },
];
