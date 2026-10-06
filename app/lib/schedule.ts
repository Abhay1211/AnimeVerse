export type ReleaseType = "TV" | "OVA" | "MOVIE";

export type ScheduleItem = {
    id: string;
    animeId: string;
    title: string;
    image: string | null;
    episode: number | null;
    airingAt: number;
    type: ReleaseType;
};

export type ScheduleResponse = {
    items: ScheduleItem[];
};
