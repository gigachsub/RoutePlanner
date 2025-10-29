export type UserLocation = {
  latitude: number;
  longitude: number;
};

export interface GroundingChunk {
  maps?: {
    uri: string;
    title: string;
    placeAnswerSources?: {
      reviewSnippets?: {
        uri: string;
        title: string;
        snippet: string;
      }[];
    }[];
  };
  web?: {
    uri: string;
    title: string;
  };
}
