import Image from "next/image";
import { Clapperboard, Users } from "lucide-react";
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
    const hasCharacters = characters && characters.length > 0;
    const hasStaff = staff && staff.length > 0;

    if (!hasCharacters && !hasStaff) {
        return (
            <div className="anime-episodes-empty">
                <p>No character or staff credits indexed for this entry.</p>
            </div>
        );
    }

    return (
        <div className="anime-detail-cast-section">
            {/* SUBSECTION 1: CHARACTERS & VOICE ACTORS */}
            {hasCharacters && (
                <div className="anime-cast-group mb-10">
                    <div className="anime-cast-subheading">
                        <Users size={14} className="text-[#c29b68]" aria-hidden="true" />
                        <h3>Characters &amp; Voice Cast ({characters.length})</h3>
                    </div>

                    <div className="anime-detail-cast-grid">
                        {characters.map((character) => (
                            <div
                                key={character.id}
                                className="anime-detail-cast-item"
                            >
                                <div className="anime-detail-cast-person">
                                    {character.image ? (
                                        <Image
                                            src={character.image}
                                            alt={character.name}
                                            width={52}
                                            height={52}
                                            className="anime-cast-avatar"
                                            loading="lazy"
                                        />
                                    ) : (
                                        <div className="anime-cast-avatar-fallback">
                                            {character.name.charAt(0)}
                                        </div>
                                    )}

                                    <div className="anime-detail-cast-person-info">
                                        <strong>{character.name}</strong>
                                        <span className="anime-cast-role-badge">
                                            {formatEnumLabel(character.role)}
                                        </span>
                                    </div>
                                </div>

                                {character.voiceActor && (
                                    <div className="anime-detail-cast-person is-va">
                                        {character.voiceActor.image ? (
                                            <Image
                                                src={character.voiceActor.image}
                                                alt={character.voiceActor.name}
                                                width={52}
                                                height={52}
                                                className="anime-cast-avatar va"
                                                loading="lazy"
                                            />
                                        ) : (
                                            <div className="anime-cast-avatar-fallback va">
                                                {character.voiceActor.name.charAt(0)}
                                            </div>
                                        )}

                                        <div className="anime-detail-cast-person-info">
                                            <strong>
                                                {character.voiceActor.name}
                                            </strong>
                                            {character.voiceActor.language && (
                                                <span className="anime-va-lang-tag">
                                                    {character.voiceActor.language}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* SUBSECTION 2: PRODUCTION CREW & STAFF */}
            {hasStaff && (
                <div className="anime-staff-group">
                    <div className="anime-cast-subheading">
                        <Clapperboard size={14} className="text-[#c29b68]" aria-hidden="true" />
                        <h3>Production Crew &amp; Key Staff ({staff.length})</h3>
                    </div>

                    <div className="anime-detail-staff-grid">
                        {staff.map((member, index) => (
                            <div
                                key={`${member.id}-${member.role}-${index}`}
                                className="anime-detail-staff-item"
                            >
                                {member.image ? (
                                    <Image
                                        src={member.image}
                                        alt={member.name}
                                        width={48}
                                        height={48}
                                        className="anime-staff-avatar"
                                        loading="lazy"
                                    />
                                ) : (
                                    <div className="anime-staff-avatar-fallback">
                                        {member.name.charAt(0)}
                                    </div>
                                )}

                                <div className="anime-detail-cast-person-info">
                                    <strong>{member.name}</strong>
                                    {member.role && (
                                        <span className="anime-staff-role-tag">
                                            {member.role}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
