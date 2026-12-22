export interface MediaEdizione {
  id: number;
  nome: string;
  anno: number;
  descrizione?: string | null;
  data_inizio?: string | null;
  data_fine?: string | null;
  attiva: boolean;
  creata_da?: number | null;
  created_at?: string;
  updated_at?: string;
  giornate_count?: number;
  album_count?: number;
  file_count?: number;
}

export interface MediaGiornata {
  id: number;
  id_edizione: number;
  nome: string;
  data_evento?: string | null;
  ordine: number;
  note?: string | null;
  edizione_nome?: string;
  edizione_anno?: number;
  album_count?: number;
  file_count?: number;
}

export interface MediaAlbum {
  id: number;
  id_giornata: number;
  nome: string;
  descrizione?: string | null;
  ordine: number;
  copertina_id?: number | null;
  giornata_nome?: string;
  edizione_nome?: string;
  edizione_anno?: number;
  id_edizione?: number;
  file_count?: number;
  foto_count?: number;
  video_count?: number;
}

export interface MediaFile {
  id: number;
  uuid: string;
  id_edizione: number;
  id_giornata: number;
  id_album: number;
  tipo: 'foto' | 'video';
  nome_originale: string;
  nome_file: string;
  percorso: string;
  miniatura?: string | null;
  mime_type: string;
  estensione: string;
  dimensione: number;
  sha256?: string;
  larghezza?: number | null;
  altezza?: number | null;
  durata_sec?: number | null;
  stato: 'pronto' | 'senza_miniatura' | 'errore';
  id_uploader?: number | null;
  eliminato_il?: string | null;
  created_at: string;
  updated_at?: string;
  album_nome?: string;
  giornata_nome?: string;
  edizione_nome?: string;
}

export interface PaginatedFiles {
  files: MediaFile[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ArchivioPanoramica {
  edizioni: { totali: number; attive: number };
  file: { foto: number; video: number; totali: number; bytes: number };
  ultimi: MediaFile[];
}

export interface UploadInitResponse {
  upload: { uuid: string; chunkSize: number; numeroChunk: number; dimensioneTotale: number };
}
