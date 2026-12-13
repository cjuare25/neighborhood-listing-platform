// @vitest-environment jsdom

import { createElement } from "react";
import type { ImageProps } from "next/image";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import PropertyCard from "./PropertyCard";
import SponsorBanner from "./SponsorBanner";
import SearchFilters from "./SearchFilters";
import type { Property, Sponsor } from "@/types";

vi.mock("next/image", () => ({
  default: ({ src, alt, onError }: ImageProps) =>
    createElement("img", {
      src: typeof src === "string" ? src : "/mock-image.jpg",
      alt,
      onError,
    }),
}));

const property: Property = {
  id: 1,
  address: "125 Maple Street",
  city: "Los Angeles, CA",
  price: "$725,000",
  bedrooms: 3,
  bathrooms: 2,
  imageUrl: "/assets/property-listing.jpg",
  imageAlt: "Illustrative single-story house.",
};

const sponsor: Sponsor = {
  id: 7,
  name: "Test Partner",
  tier: "GOLD",
  destinationUrl: "https://example.com/demo",
  bannerUrl: "/assets/business-partner.jpg",
  bannerAlt: "Illustrative business storefront.",
  status: "APPROVED",
};

describe("PropertyCard semantics", () => {
  it("names its article from the property heading and exposes facts", () => {
    render(<PropertyCard property={property} isFavorite={false} onToggleFavorite={vi.fn()} />);
    const article = screen.getByRole("article", { name: property.address });
    expect(within(article).getByRole("heading", { level: 3 })).toHaveTextContent(property.address);
    expect(within(article).getByRole("list", { name: "Property facts" })).toHaveTextContent("3 bedrooms");
  });

  it("keeps favorite activation independent of the heading link", async () => {
    const toggle = vi.fn();
    const user = userEvent.setup();
    render(<PropertyCard
      property={{ ...property, detailUrl: "/properties/1" }}
      isFavorite={false}
      onToggleFavorite={toggle}
    />);

    const heading = screen.getByRole("heading", { name: property.address });
    expect(within(heading).getByRole("link")).toHaveAttribute("href", "/properties/1");

    const favorite = screen.getByRole("button", {
      name: "Add 125 Maple Street to favorites",
    });
    expect(favorite.closest("a")).toBeNull();
    await user.click(favorite);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(favorite).toHaveAttribute("aria-pressed", "false");
  });

  it("provides an accessible fallback when the photograph fails", () => {
    render(<PropertyCard property={property} isFavorite={true} onToggleFavorite={vi.fn()} />);
    fireEvent.error(screen.getByRole("img", { name: property.imageAlt }));
    expect(screen.getByRole("img", {
      name: "Property photo unavailable. " + property.imageAlt,
    })).toBeInTheDocument();
    expect(screen.getByRole("button", {
      name: "Remove 125 Maple Street from favorites",
    })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("SponsorBanner semantics", () => {
  it("identifies its landmark and discloses a demonstration placement", () => {
    render(<SponsorBanner sponsor={sponsor} />);
    const banner = screen.getByRole("complementary", { name: sponsor.name });
    expect(banner).toHaveTextContent("Demonstration sponsor");
    expect(banner).toHaveTextContent("no business sponsorship is implied");
    expect(within(banner).queryByRole("link")).not.toBeInTheDocument();
  });

  it("labels a supplied external destination and protects the new tab", () => {
    render(<SponsorBanner sponsor={{
      ...sponsor,
      destinationUrl: "https://partner.test/offer",
    }} />);
    const link = screen.getByRole("link", {
      name: /Visit sponsor: Test Partner.*Opens in a new tab/,
    });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(link).toHaveAttribute("aria-describedby");
  });

  it.each(["PENDING", "REJECTED"] as const)(
    "does not display a %s sponsor",
    (status) => {
      render(<SponsorBanner sponsor={{ ...sponsor, status }} />);
      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    },
  );

  it("does not render an unsafe destination", () => {
    render(<SponsorBanner sponsor={{
      ...sponsor, destinationUrl: "javascript:alert(1)",
    }} />);
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
});

describe("SearchFilters accessibility and behavior", () => {
  const cities = ["Los Angeles, CA", "Pasadena, CA", "Long Beach, CA"];

  it("provides labeled fields and natural keyboard navigation without trapping focus", async () => {
    const user = userEvent.setup();
    render(<SearchFilters cities={cities} onSearch={vi.fn()} />);

    await user.tab();
    expect(screen.getByLabelText("City", { exact: true })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText("Minimum bedrooms", { exact: true })).toHaveFocus();
    await user.tab();
    const submit = screen.getByRole("button", { name: "Search properties" });
    expect(submit).toHaveFocus();
    await user.tab();
    expect(submit).not.toHaveFocus();
  });

  it("associates validation feedback with the field and moves focus to it", async () => {
    const user = userEvent.setup();
    const search = vi.fn();
    render(<SearchFilters cities={cities} onSearch={search} />);

    const bedrooms = screen.getByLabelText<HTMLSelectElement>("Minimum bedrooms");
    const invalid = document.createElement("option");
    invalid.value = "3.5";
    invalid.textContent = "Invalid test option";
    bedrooms.append(invalid);
    fireEvent.change(bedrooms, { target: { value: "3.5" } });

    await user.click(screen.getByRole("button", { name: "Search properties" }));
    const alert = screen.getByRole("alert");
    expect(bedrooms).toHaveFocus();
    expect(bedrooms).toHaveAttribute("aria-invalid", "true");
    expect(bedrooms).toHaveAttribute("aria-describedby", alert.id);
    expect(search).not.toHaveBeenCalled();
  });

  it("debounces changes and submits only the final selection", () => {
    vi.useFakeTimers();
    const search = vi.fn();
    render(<SearchFilters cities={cities} onSearch={search} />);

    const city = screen.getByLabelText("City", { exact: true });
    fireEvent.change(city, { target: { value: "Pasadena, CA" } });
    fireEvent.change(city, { target: { value: "Long Beach, CA" } });

    act(() => vi.advanceTimersByTime(349));
    expect(search).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));

    expect(search).toHaveBeenCalledExactlyOnceWith({
      city: "Long Beach, CA",
      minBedrooms: 0,
    });
  });
});
