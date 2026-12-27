"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, MessageCircle, Search, SlidersHorizontal, Star } from "lucide-react";
import Link from "next/link";
import { avatarUrl, specializations, type Astrologer } from "@/lib/astrologers";

export function AstrologerDirectory({ astrologers }: { astrologers: Astrologer[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All expertise");
  const [availability, setAvailability] = useState("Everyone");
  const [language, setLanguage] = useState("Any language");
  const [experience, setExperience] = useState("Any experience");
  const [maxPrice, setMaxPrice] = useState("Any price");

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return astrologers.filter((astrologer) => {
      const matchesTerm =
        !term ||
        [astrologer.name, ...astrologer.specializations].some((value) =>
          value.toLowerCase().includes(term),
        );
      const matchesCategory =
        category === "All expertise" || astrologer.specializations.includes(category);
      const matchesAvailability =
        availability === "Everyone" || (availability === "Online now" && astrologer.online);
      const matchesLanguage = language === "Any language" || astrologer.languages.includes(language);
      const matchesExperience = experience === "Any experience" ||
        (experience === "5+ years" && astrologer.experience >= 5) ||
        (experience === "10+ years" && astrologer.experience >= 10);
      const matchesPrice = maxPrice === "Any price" ||
        (maxPrice === "Under ₹30/min" && astrologer.price < 30) ||
        (maxPrice === "Under ₹40/min" && astrologer.price < 40);
      return matchesTerm && matchesCategory && matchesAvailability && matchesLanguage && matchesExperience && matchesPrice;
    });
  }, [availability, category, experience, language, maxPrice, query, astrologers]);

  return (
    <section className="directory-section" id="astrologers">
      <div className="section-heading">
        <div>
          <span className="eyebrow">A little guidance goes a long way</span>
          <h2>Meet your astrologer</h2>
        </div>
        <Link className="text-link" href="/astrologers">
          Explore all astrologers <ArrowUpRight size={17} />
        </Link>
      </div>

      <div className="directory-tools">
        <label className="search-field">
          <Search size={19} aria-hidden="true" />
          <input
            aria-label="Search by name or expertise"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a name or expertise"
            value={query}
          />
        </label>
        <label className="filter-field">
          <SlidersHorizontal size={17} aria-hidden="true" />
          <select
            aria-label="Filter by expertise"
            onChange={(event) => setCategory(event.target.value)}
            value={category}
          >
            <option>All expertise</option>
            {specializations.map((specialization) => (
              <option key={specialization}>{specialization}</option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <select aria-label="Filter by language" onChange={(event) => setLanguage(event.target.value)} value={language}>
            <option>Any language</option>
            {[...new Set(astrologers.flatMap((astrologer) => astrologer.languages))].sort().map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="filter-field">
          <select aria-label="Filter by experience" onChange={(event) => setExperience(event.target.value)} value={experience}>
            <option>Any experience</option><option>5+ years</option><option>10+ years</option>
          </select>
        </label>
        <label className="filter-field">
          <select aria-label="Filter by price" onChange={(event) => setMaxPrice(event.target.value)} value={maxPrice}>
            <option>Any price</option><option>Under ₹30/min</option><option>Under ₹40/min</option>
          </select>
        </label>
        <label className="filter-field">
          <select
            aria-label="Filter by availability"
            onChange={(event) => setAvailability(event.target.value)}
            value={availability}
          >
            <option>Everyone</option>
            <option>Online now</option>
          </select>
        </label>
      </div>

      <div className="astrologer-grid">
        {results.map((astrologer) => (
          <article className="astrologer-card" key={astrologer.id}>
            <Link
              aria-label={`View ${astrologer.name}'s profile`}
              className="astrologer-photo-link"
              href={`/astrologers/${astrologer.id}`}
            >
              {/* Original sample illustrations; approved live profiles use private Supabase Storage URLs. */}
              <span className="portrait-monogram" aria-hidden="true">{astrologer.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
              {(astrologer.imageUrl || astrologer.image) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" className="astrologer-photo" onError={(event) => { event.currentTarget.style.display = "none"; }} src={astrologer.imageUrl ?? avatarUrl(astrologer.image)} />
              )}
            </Link>
            <div className="astrologer-card-content">
              <div className="card-title-row">
                <div>
                  <Link className="astrologer-name" href={`/astrologers/${astrologer.id}`}>
                    {astrologer.name}
                  </Link>
                  <p className="astrologer-title">{astrologer.title}</p>
                </div>
                <span className="rating"><Star size={14} fill="currentColor" /> {astrologer.rating}</span>
              </div>
              <p className="specialization-line">{astrologer.specializations.join(" · ")}</p>
              <div className="card-meta">
                <span>{astrologer.experience} years experience</span>
                <span>{astrologer.languages.join(", ")}</span>
              </div>
              <div className="card-bottom">
                <div className="price"><strong>₹{astrologer.price}</strong> <span>/ min</span></div>
                <span className={`availability ${astrologer.online ? "is-online" : ""}`}>
                  <i /> {astrologer.online ? "Available" : "Away"}
                </span>
              </div>
              <div className="card-actions">
                <Link className="button button-outline" href={`/astrologers/${astrologer.id}`}>
                  View profile
                </Link>
                <Link className="button button-primary button-chat" href="/signup">
                  <MessageCircle size={16} /> Chat now
                </Link>
              </div>
            </div>
          </article>
        ))}
        {results.length === 0 && (
          <div className="empty-results">
            <span className="empty-icon"><Search size={20} /></span>
            <h3>No astrologers found</h3>
            <p>Try a different name or area of expertise.</p>
          </div>
        )}
      </div>
    </section>
  );
}
