import type { FamilyKey } from "@/services/genres/families";

// Quién representa a cada familia de géneros en `/explore` (openspec: redesign-explore-genre-portraits, D1). Es una decisión editorial, como
// la lista de escenas: se muestra el primero (en una escena, los tres primeros) que esté en la base con una foto utilizable, y si no alcanzan
// completa el orden automático de `family-portraits.ts`. Los que falten los trae `scripts/load-genre-portraits.ts`.

export interface PortraitPick {
  /** MBID del artista en MusicBrainz: el nombre no basta para identificarlo. */
  mbid: string;
  /** Solo para leer la lista y los informes del script; la página usa el nombre de la base. */
  name: string;
  /** Punto de encuadre (`object-position`) si el de siempre corta la cara. */
  focus?: string;
}

export const PORTRAIT_PICKS: Partial<Record<FamilyKey, readonly PortraitPick[]>> = {
  rock: [
    { mbid: "b071f9fa-14b0-4217-8e97-eb41da73f598", name: "The Rolling Stones", focus: "50% 30%" },
    { mbid: "5441c29d-3602-4898-b1a1-b77fa23b8e50", name: "David Bowie" },
    { mbid: "0383dadf-2a4e-4d10-a46a-e9e041da8eb3", name: "Queen" },
  ],
  metal: [
    { mbid: "5182c1d9-c7d2-4dad-afa0-ccfeada921a8", name: "Black Sabbath", focus: "50% 25%" },
    { mbid: "65f4f0c5-ef9e-490c-aee3-909e7ae6b2ab", name: "Metallica" },
    { mbid: "ca891d65-d9b0-4258-89f7-e6ba29d83767", name: "Iron Maiden" },
  ],
  punk: [
    { mbid: "8f92558c-2baa-4758-8c38-615519e9deda", name: "The Clash" },
    { mbid: "c07f0676-9143-4217-8a9f-4c26bd636f13", name: "My Chemical Romance", focus: "50% 45%" },
    { mbid: "d6ed7887-a401-47a8-893c-34b967444d26", name: "Ramones" },
  ],
  pop: [
    { mbid: "1882fe91-cdd9-49c9-9956-8e06a3810bd4", name: "Sabrina Carpenter" },
    { mbid: "20244d07-534f-4eff-b4d4-930878889970", name: "Taylor Swift" },
    { mbid: "79239441-bfd5-4981-a70c-55c3f15c1287", name: "Madonna" },
  ],
  electronic: [
    { mbid: "1e4e9db7-5068-4a9c-bdd0-5777e47172c8", name: "FKA twigs" },
    { mbid: "056e4f3e-d505-4dad-8ec1-d04f521cbb56", name: "Daft Punk" },
    { mbid: "f22942a1-6f70-4f48-866e-238cb2308fbd", name: "Aphex Twin" },
  ],
  "hip-hop": [
    { mbid: "381086ea-f511-4aba-bdf9-71c753dc5077", name: "Kendrick Lamar", focus: "50% 8%" },
    { mbid: "f90e8b26-9e52-4669-a5c9-e28529c47894", name: "Snoop Dogg" },
    { mbid: "a0b8cb9e-7532-45fe-a74c-30e7c4009a39", name: "Missy Elliott" },
  ],
  rnb: [
    { mbid: "272989c8-5535-492d-a25c-9f58803e027f", name: "SZA", focus: "50% 8%" },
    { mbid: "db76c5ca-d555-4f09-b1db-baa1b713d875", name: "Mary J. Blige" },
    { mbid: "2f9ecbed-27be-40e6-abca-6de49d50299e", name: "Aretha Franklin" },
  ],
  jazz: [
    { mbid: "54799c0e-eb45-4eea-996d-c4d71a63c499", name: "Ella Fitzgerald" },
    { mbid: "561d854a-6a28-4aa7-8c99-323e6ce46c2a", name: "Miles Davis" },
    { mbid: "b625448e-bf4a-41c3-a421-72ad46cdb831", name: "John Coltrane" },
  ],
  blues: [
    { mbid: "b0122194-c49a-46a1-ade7-84d1d76bd8e9", name: "John Lee Hooker" },
    { mbid: "dcb03ce3-67a5-4eb3-b2d1-2a12d93a38f3", name: "B.B. King" },
    { mbid: "f86f1f07-d182-45ce-ae93-ef610880ca72", name: "Muddy Waters" },
  ],
  folk: [
    { mbid: "96855c21-b832-4366-ba12-0d2330c36a86", name: "Phoebe Bridgers", focus: "50% 25%" },
    { mbid: "72c536dc-7137-4477-a521-567eeb840fa8", name: "Bob Dylan", focus: "50% 8%" },
    { mbid: "a6de8ef9-b1a1-4756-97aa-481bbb8a4069", name: "Joni Mitchell", focus: "50% 10%" },
  ],
  country: [
    { mbid: "1a46826b-4d73-4e04-8590-f36c9d832f9e", name: "Waylon Jennings", focus: "50% 8%" },
    { mbid: "1d543e07-d0d2-4834-a8db-d65c50c2a856", name: "Dolly Parton" },
    { mbid: "d43d12a1-2dc9-4257-a2fd-0a3bb1081b86", name: "Johnny Cash", focus: "50% 35%" },
  ],
  classical: [
    { mbid: "24f1766e-9635-4d58-a4d4-9413f9f98a4c", name: "Johann Sebastian Bach", focus: "50% 12%" },
    { mbid: "b972f589-fb0e-474e-b64a-803b0364fa75", name: "Wolfgang Amadeus Mozart" },
    { mbid: "36df8e64-6ec6-4342-9045-e962ab9effb3", name: "Clara Schumann" },
  ],
  experimental: [
    { mbid: "b5179744-f217-4455-9d8b-17b8d4fdeb93", name: "Buckethead", focus: "50% 10%" },
    { mbid: "86809b51-cbe2-45f1-804a-e66eed635dea", name: "Laurie Anderson" },
    { mbid: "7ec4a553-73e5-4c0d-a071-a82b83a309e6", name: "John Zorn" },
  ],
  ambient: [
    { mbid: "67468e38-0c90-4318-b2d2-0c18b7b1e144", name: "Deep Forest", focus: "50% 55%" },
    { mbid: "ff95eb47-41c4-4f7f-a104-cdc30f02e872", name: "Brian Eno" },
    { mbid: "4967c0a1-b9f3-465e-8440-4598fd9fc33c", name: "Enya" },
  ],
  reggae: [
    { mbid: "7217d3fb-a04b-429d-abcf-a74265a93c73", name: "Freddie McGregor" },
    { mbid: "ed2ac1e9-d51d-4eff-a2c2-85e81abd6360", name: "Bob Marley" },
    { mbid: "2caa54a7-b08c-41da-b892-3a41abe778be", name: "Jimmy Cliff" },
  ],
  korean: [
    { mbid: "779351de-0da5-4943-928b-495a3c40e8c0", name: "JENNIE" },
    { mbid: "b3977da4-f899-4328-921b-ecc599a5618a", name: "j-hope" },
    { mbid: "cbe629e3-fbbd-4071-9e12-4c5074c2231b", name: "KISS OF LIFE", focus: "62% 0%" },
    { mbid: "0d79fe8e-ba27-4859-bb8c-2f255f346853", name: "BTS" },
  ],
  japanese: [
    { mbid: "28abfefb-cceb-4605-8330-a53b6d161403", name: "=LOVE", focus: "50% 40%" },
    { mbid: "b539e453-c4fe-47e3-8a07-8517eac74429", name: "Hikaru Utada" },
    { mbid: "df6c619f-4334-43e2-8b6a-4a32af1e4f85", name: "YOASOBI" },
    { mbid: "486067ad-56d6-48b5-957b-d6cfe3e1af73", name: "Perfume" },
  ],
  latin: [
    { mbid: "89aa5ecb-59ad-46f5-b3eb-2d424e941f19", name: "Bad Bunny" },
    { mbid: "9a3bf45c-347d-4630-894d-7cf3e8e0b632", name: "Santana", focus: "50% 0%" },
    { mbid: "d2b3524f-67e8-45ef-bfc1-693cac525135", name: "Farruko" },
    { mbid: "bf24ca37-25f4-4e34-9aec-460b94364cfc", name: "Shakira" },
  ],
  brazilian: [
    { mbid: "f07dbc2f-317b-470f-bad4-5f1b0eb6faf1", name: "Caetano Veloso" },
    { mbid: "cf6b70f6-2616-481c-912c-0263cabfc974", name: "Gilberto Gil" },
    { mbid: "e9e85a54-074c-4d29-a886-bcaaa9d44f9f", name: "Elis Regina" },
  ],
  iberian: [
    { mbid: "25f3abd9-63b5-471a-bd25-feb9672dfa11", name: "ROSALÍA" },
    { mbid: "7bc8dd01-35ea-4b18-a64d-3a364dc76a52", name: "Paco de Lucía" },
    { mbid: "1f25c419-4084-40bc-9bac-c39f375384c5", name: "Camarón de la Isla" },
  ],
  european: [
    { mbid: "4d483147-c871-48c4-8470-85e5a66381c5", name: "Celtic Woman", focus: "40% 10%" },
    { mbid: "e9a4b76a-cf82-46f5-a166-e93473624189", name: "Gilbert Bécaud" },
    { mbid: "f931ccfa-5c64-4bee-94c0-32fb1a6876c3", name: "Christy Moore", focus: "45% 20%" },
  ],
};
