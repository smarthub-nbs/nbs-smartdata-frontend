export interface BackendCategory {
  id: string;
  name: string;
  slug: string;
}

export interface BackendDatasetMetadata {
  id: string;
  title: string;
  description: string;
  license: string;
  frequency: string;
  region: string;
  year: number | null;
  unit?: string;
  revision?: string;
  publisher_name: string;
}

export interface BackendDatasetFile {
  id: string;
  filename: string;
  file_size?: number | null;
  file_format: string;
  is_primary: boolean;
  is_safe?: boolean;
  validation_status?: string;
}

export interface BackendDatasetVersion {
  version_number: number | string;
  changelog?: string;
  created_by?: string | null;
  files?: BackendDatasetFile[];
}

export interface BackendTag {
  id: string;
  name: string;
  slug: string;
}

export interface BackendDataset {
  id: string;
  slug: string;
  status?: string;
  publisher_user_id?: string | null;
  category: BackendCategory | null;
  metadata?: BackendDatasetMetadata[];
  tags?: BackendTag[];
  versions?: BackendDatasetVersion[];
  published_at: string | null;
}
