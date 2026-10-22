import { describe, expect, it } from "vitest";
import { blockedHostReason, isPrivateIPv4, isPrivateIPv6, parsePublicUrl } from "./safe-url";

describe("safe URL guard for data-source functions", () => {
  it("recognises private, loopback and metadata IPv4 addresses", () => {
    for (const ip of ["10.0.0.5", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.1.10", "100.64.0.1", "0.0.0.0", "224.0.0.1"]) expect(isPrivateIPv4(ip)).toBe(true);
    for (const ip of ["8.8.8.8", "172.32.0.1", "172.15.0.1", "93.184.216.34", "100.128.0.1"]) expect(isPrivateIPv4(ip)).toBe(false);
  });

  it("recognises private IPv6 addresses including IPv4-mapped ones", () => {
    for (const ip of ["::1", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.1.2.3"]) expect(isPrivateIPv6(ip)).toBe(true);
    expect(isPrivateIPv6("2606:4700:4700::1111")).toBe(false);
  });

  it("blocks internal host names", () => {
    for (const host of ["localhost", "db.internal", "printer.local", "rig.lan", "app.localhost"]) expect(blockedHostReason(host)).not.toBeNull();
    expect(blockedHostReason("live.openlab.app")).toBeNull();
  });

  it("accepts public https addresses and rejects everything else", () => {
    expect(parsePublicUrl("https://live.openlab.app").hostname).toBe("live.openlab.app");
    expect(() => parsePublicUrl("ftp://example.com")).toThrow(/http/);
    expect(() => parsePublicUrl("http://example.com", { requireHttps: true })).toThrow(/https/);
    expect(() => parsePublicUrl("https://user:pass@example.com")).toThrow(/user name/);
    expect(() => parsePublicUrl("http://169.254.169.254/latest/meta-data")).toThrow(/Private/);
    expect(() => parsePublicUrl("http://2130706433/")).toThrow(/Private/); // decimal form of 127.0.0.1
    expect(() => parsePublicUrl("http://[::1]:8080/")).toThrow(/Private/);
    expect(() => parsePublicUrl("not a url")).toThrow(/valid URL/);
  });
});
