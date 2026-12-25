// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "KMVCUAAnimator",
    platforms: [.macOS(.v14)],
    products: [.executable(name: "kmv-cua-animator", targets: ["CuaAnimator"])],
    targets: [
        .executableTarget(name: "CuaAnimator", path: "macos"),
        .testTarget(name: "CuaAnimatorTests", dependencies: ["CuaAnimator"], path: "tests/swift"),
    ],
    swiftLanguageModes: [.v6]
)
