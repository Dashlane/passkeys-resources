"use client";

import { useState } from "react";
import Image from "next/image";
import data from "../../public/domains.json";
import emptyIcon from "../../public/link.svg";
import passkeyIcon from "../../public/passkey.svg";
import searchIcon from "../../public/search.svg";
import dashlaneIcon from "../../public/dashlane.svg";
import enrollIcon from "../../public/enroll.svg";
import manageIcon from "../../public/manage.svg";

type SortedField = "domain" | "name" | "enroll" | "manage";

const getDisplayName = (item: { name: string; domain: string }) => {
    const name = item.name.replace(/\s+/g, " ").trim();
    return name !== "" ? name : item.domain.charAt(0).toUpperCase() + item.domain.slice(1);
};

const SortArrow = ({ ascending, className = "" }: { ascending: boolean; className?: string }) => (
    <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`inline h-5 w-5 ${ascending ? "" : "rotate-180"} ${className}`}
    >
        <path d="M5 8l5 5 5-5" />
    </svg>
);

const Page = () => {
    const [searchTerm, setSearchTerm] = useState("");
    const [sortedField, setSortedField] = useState<SortedField>("domain");
    const [sortedAscending, setSortedAscending] = useState(true);

    const filteredData = data.filter((item) => item.domain.toLowerCase().includes(searchTerm.toLowerCase()));

    const sortData = (field: SortedField) => {
        if (sortedField === field) {
            setSortedAscending(!sortedAscending);
        } else {
            setSortedField(field);
            setSortedAscending(true);
        }
    };

    const sortedData = sortedField
        ? [...filteredData].sort((a, b) => {
              if (sortedField === "enroll" || sortedField === "manage") {
                  // "Down" (ascending) mode lists sites that have the link first, then by domain
                  const hasA = a.endpoints[sortedField] !== "";
                  const hasB = b.endpoints[sortedField] !== "";
                  if (hasA !== hasB) return (hasA ? -1 : 1) * (sortedAscending ? 1 : -1);
                  return a.domain.toLowerCase().localeCompare(b.domain.toLowerCase());
              }

              const fieldA = (sortedField === "name" ? getDisplayName(a) : { ...a.endpoints, ...a }[sortedField]).toLowerCase();
              const fieldB = (sortedField === "name" ? getDisplayName(b) : { ...b.endpoints, ...b }[sortedField]).toLowerCase();

              if (fieldA < fieldB) return sortedAscending ? -1 : 1;
              if (fieldA > fieldB) return sortedAscending ? 1 : -1;
              return 0;
          })
        : filteredData;

    return (
        <>
            <div className="background-major px-4 py-8">
                <div className="mx-auto max-w-xl flex flex-col justify-center">
                    <h1 className="text-3xl text-center font-bold mb-4 color-major">
                        <Image alt="Passkey icon" height={40} src={passkeyIcon} className="inline pb-1 mr-1" />
                        Passkeys Directory
                    </h1>

                    <p className="text-sm text-center text-gray-500 dark:text-white mb-6">
                        Passkeys Directory is a community-driven index of websites, apps, and services that offer
                        signing in with passkeys.
                    </p>

                    <a href="https://www.dashlane.com" target="_blank">
                        <Image alt="Dashlane logo" height={30} src={dashlaneIcon} className="mx-auto mb-6" />
                    </a>

                    <form className="mb-4 relative">
                        <input
                            type="text"
                            placeholder="Search by domain"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="border border-gray-300 text-gray-600 rounded-2xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full pr-10"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                            <Image alt="Search icon" height={20} src={searchIcon} />
                        </div>
                    </form>
                </div>
            </div>

            <div className="mx-auto w-full max-w-7xl px-4 md:px-8 py-8">
                <div className="md:hidden">
                    <div className="flex items-center gap-2 mb-4 text-sm text-gray-500 dark:text-white">
                        <label htmlFor="mobile-sort">Sort by</label>
                        <div className="inline-flex items-stretch overflow-hidden rounded-xl border border-gray-300 bg-white text-gray-600 focus-within:ring-2 focus-within:ring-blue-500">
                            <select
                                id="mobile-sort"
                                value={sortedField}
                                onChange={(e) => {
                                    setSortedField(e.target.value as SortedField);
                                    setSortedAscending(true);
                                }}
                                className="appearance-none cursor-pointer bg-transparent py-1 pl-3 pr-2 focus:outline-none"
                            >
                                <option value="domain">Domain</option>
                                <option value="name">Name</option>
                                <option value="enroll">Enroll</option>
                                <option value="manage">Manage</option>
                            </select>
                            <button
                                type="button"
                                onClick={() => setSortedAscending(!sortedAscending)}
                                aria-label={sortedAscending ? "Sort direction: down. Tap to reverse" : "Sort direction: up. Tap to reverse"}
                                className="flex items-center border-l border-gray-300 px-2 hover:bg-gray-50"
                            >
                                <SortArrow ascending={sortedAscending} className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                    <ul className="space-y-3">
                        {sortedData.map((item) => (
                            <li
                                key={item.domain}
                                className="border rounded-2xl p-4 bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700 dark:text-white"
                            >
                                <div className="flex items-center gap-3">
                                    {item.icon !== "" ? (
                                        <Image
                                            src={item.icon}
                                            alt={item.name}
                                            width={32}
                                            height={32}
                                            className="h-8 w-8 shrink-0"
                                        />
                                    ) : (
                                        <Image src={emptyIcon} alt={item.name} className="h-8 w-8 shrink-0" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <a
                                            href={"https://" + item.domain}
                                            rel="nofollow"
                                            target="_blank"
                                            className="font-medium hover:underline break-words"
                                        >
                                            {item.domain}
                                        </a>
                                        <div className="text-sm text-gray-500 dark:text-gray-300 break-words">
                                            {getDisplayName(item)}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        {item.endpoints.enroll !== "" && (
                                            <a
                                                href={item.endpoints.enroll}
                                                rel="nofollow"
                                                target="_blank"
                                                title={item.endpoints.enroll}
                                            >
                                                <Image className="hover:opacity-70" alt="Enroll icon" height={25} src={enrollIcon} />
                                            </a>
                                        )}
                                        {item.endpoints.manage !== "" && (
                                            <a
                                                href={item.endpoints.manage}
                                                rel="nofollow"
                                                target="_blank"
                                                title={item.endpoints.manage}
                                            >
                                                <Image className="hover:opacity-70" alt="Manage icon" height={25} src={manageIcon} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                                {item.description !== "" && (
                                    <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 line-clamp-3">
                                        {item.description}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="hidden md:block border rounded-2xl overflow-hidden overflow-x-auto border-gray-200 dark:border-gray-700">
                    <table className="table-fixed min-w-full divide-y divide-gray-200 dark:divide-gray-500 rounded-2xl">
                        <thead>
                            <tr>
                                <th
                                    className="px-6 py-3 bg-gray-50 dark:bg-slate-700 dark:text-white text-left text-xs leading-4 font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                                    onClick={() => sortData("domain")}
                                >
                                    Domain
                                    {sortedField === "domain" && (
                                        <SortArrow ascending={sortedAscending} className="ml-1" />
                                    )}
                                </th>
                                <th
                                    className="px-6 py-3 bg-gray-50 dark:bg-slate-700 dark:text-white text-left text-xs leading-4 font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                                    onClick={() => sortData("name")}
                                >
                                    Name
                                    {sortedField === "name" && (
                                        <SortArrow ascending={sortedAscending} className="ml-1" />
                                    )}
                                </th>
                                <th className="px-6 py-3 bg-gray-50 dark:bg-slate-700 dark:text-white text-left text-xs leading-4 font-medium text-gray-500 uppercase tracking-wider">
                                    Description
                                </th>
                                <th
                                    className="w-36 whitespace-nowrap px-6 py-3 bg-gray-50 dark:bg-slate-700 dark:text-white text-left text-xs leading-4 font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                                    onClick={() => sortData("enroll")}
                                >
                                    Enroll
                                    {sortedField === "enroll" && (
                                        <SortArrow ascending={sortedAscending} className="ml-1" />
                                    )}
                                </th>
                                <th
                                    className="w-36 whitespace-nowrap px-6 py-3 bg-gray-50 dark:bg-slate-700 dark:text-white text-left text-xs leading-4 font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                                    onClick={() => sortData("manage")}
                                >
                                    Manage
                                    {sortedField === "manage" && (
                                        <SortArrow ascending={sortedAscending} className="ml-1" />
                                    )}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-slate-800 divide-y divide-gray-200 dark:divide-gray-600">
                            {sortedData.map((item) => (
                                <tr
                                    key={item.domain}
                                    className="odd:bg-white even:bg-gray-100 hover:bg-gray-100 dark:odd:bg-gray-800 dark:even:bg-gray-700 dark:hover:bg-gray-700"
                                >
                                    <td className="px-6 py-4 whitespace-no-wrap">
                                        <div className="flex items-center gap-3">
                                            {item.icon !== "" ? (
                                                <Image
                                                    src={item.icon}
                                                    alt={item.name}
                                                    width={32}
                                                    height={32}
                                                    className="h-8 w-8 shrink-0"
                                                />
                                            ) : (
                                                <Image src={emptyIcon} alt={item.name} className="h-8 w-8 shrink-0" />
                                            )}
                                            <a
                                                href={"https://" + item.domain}
                                                rel="nofollow"
                                                target="_blank"
                                                className="hover:underline "
                                            >
                                                {item.domain}
                                            </a>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-no-wrap">
                                        {getDisplayName(item)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-no-wrap">{item.description}</td>
                                    <td className="px-6 py-4 whitespace-no-wrap text-center">
                                        {item.endpoints.enroll !== "" && (
                                            <a
                                                href={item.endpoints.enroll}
                                                rel="nofollow"
                                                target="_blank"
                                                title={item.endpoints.enroll}
                                            >
                                                <Image
                                                    className="inline hover:opacity-70"
                                                    alt="Enroll icon"
                                                    height={25}
                                                    src={enrollIcon}
                                                />
                                            </a>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-no-wrap text-center">
                                        {item.endpoints.manage !== "" && (
                                            <a
                                                href={item.endpoints.manage}
                                                rel="nofollow"
                                                target="_blank"
                                                title={item.endpoints.manage}
                                            >
                                                <Image
                                                    className="inline hover:opacity-70"
                                                    alt="Manage icon"
                                                    height={25}
                                                    src={manageIcon}
                                                />
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="text-center text-sm text-gray-500 dark:text-white mt-4">
                    {" "}
                    This website is provided by{" "}
                    <a
                        href="https://www.dashlane.com/"
                        className="font-medium text-blue-600 dark:text-blue-500 hover:underline"
                    >
                        Dashlane
                    </a>{" "}
                    as a free resource for the community. Contribute on{" "}
                    <a
                        href="https://github.com/Dashlane/passkeys-resources"
                        className="font-medium text-blue-600 dark:text-blue-500 hover:underline"
                    >
                        GitHub
                    </a>
                    .
                </p>
            </div>
        </>
    );
};

export default Page;
