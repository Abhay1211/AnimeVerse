import type { AnimeCharacter, AnimeStaffMember } from "../../data/anime";

/** AniList SCREAMING_SNAKE enum value -> "Screaming Snake". */
function formatEnumLabel(value: string): string {
    return value
        .toLowerCase()
        .split("_")
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export type AnimeDetailCastAndStaffProps = {
    characters: AnimeCharacter[];
    staff: AnimeStaffMember[];
};

export default function AnimeDetailCastAndStaff({
    characters,
    staff,
}: AnimeDetailCastAndStaffProps) {
    if (
        (!characters || characters.length === 0) &&
        (!staff || staff.length === 0)
    ) {
        return null;
    }

    return (
        <div className="anime-detail-cast-section">
            <div className="anime-detail-section-heading">
                <span>PEOPLE</span>
                <h3>Characters &amp; Staff</h3>
            </div>

            {characters.length > 0 && (
                <div className="anime-detail-cast-grid">
                    {characters.map((character) => (
                        <div
                            key={character.id}
                            className="anime-detail-cast-item"
                        >
                            <div className="anime-detail-cast-person">
                                {character.image && (
                                    <img src={character.image} alt="" />
                                )}

                                <div className="anime-detail-cast-person-info">
                                    <strong>{character.name}</strong>
                                    <span>
                                        {formatEnumLabel(character.role)}
                                    </span>
                                </div>
                            </div>

                            {character.voiceActor && (
                                <div className="anime-detail-cast-person is-va">
                                    {character.voiceActor.image && (
                                        <img
                                            src={character.voiceActor.image}
                                            alt=""
                                        />
                                    )}

                                    <div className="anime-detail-cast-person-info">
                                        <strong>
                                            {character.voiceActor.name}
                                        </strong>
                                        {character.voiceActor.language && (
                                            <span>
                                                {character.voiceActor.language}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {staff.length > 0 && (
                <>
                    <p className="anime-detail-staff-heading">Staff</p>

                    <div className="anime-detail-staff-grid">
                        {staff.map((member, index) => (
                            <div
                                key={`${member.id}-${member.role}-${index}`}
                                className="anime-detail-staff-item"
                            >
                                {member.image && (
                                    <img src={member.image} alt="" />
                                )}

                                <div className="anime-detail-cast-person-info">
                                    <strong>{member.name}</strong>
                                    {member.role && (
                                        <span>{member.role}</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
