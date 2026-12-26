import XCTest

final class PlayTests: XCTestCase {
    let app = XCUIApplication()
    func tap(_ label: String, file: StaticString = #filePath, line: UInt = #line) {
        let b = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: 20), "no button \(label)", file: file, line: line)
        b.tap()
    }
    func text(_ s: String) -> XCUIElement { app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", s)).firstMatch }
    func shot(_ name: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a) }

    /// Create a wizard, learn, prepare and cast Mage Armor, then restart: everything must still be there.
    func testPlayAndRestart() {
        continueAfterFailure = false
        app.launch()
        tap("Create character")
        // The dialog must be tall enough to show its choices (it once collapsed in WebKit only).
        let choice = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Enter manually'")).firstMatch
        XCTAssertTrue(choice.waitForExistence(timeout: 20)); shot("1-create")
        let close = app.webViews.buttons["CLOSE"].firstMatch
        XCTAssertLessThanOrEqual(choice.frame.maxY, close.frame.minY + 1, "dialog content is cut off")
        tap("Enter manually"); tap("Edit name")
        let name = app.webViews.textFields.firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10)); name.tap(); name.typeText("Valorin"); tap("DONE")
        tap("Edit classes"); tap("Add a class"); tap("DONE")
        for _ in 0..<6 { tap("Raise int") }
        tap("Edit spells known")
        let filter = app.webViews.searchFields.matching(NSPredicate(format: "label == 'Filter' OR placeholderValue == 'Filter'")).firstMatch
        XCTAssertTrue(filter.waitForExistence(timeout: 10)); filter.tap(); filter.typeText("Mage Armor")
        let spell = app.webViews.switches.matching(NSPredicate(format: "label BEGINSWITH 'Mage Armor Level 1'")).firstMatch
        XCTAssertTrue(spell.waitForExistence(timeout: 10)); shot("2-spells"); spell.tap(); tap("DONE"); shot("3-editor")
        tap("SAVE CHANGES")
        if app.webViews.buttons["Prepare Spells"].exists { tap("Prepare Spells") }
        tap("Level 1"); shot("4-names"); tap("Mage Armor")
        XCTAssertTrue(app.webViews.buttons["VIEW RULES"].waitForExistence(timeout: 10)); shot("4-expanded")
        tap("PREPARE"); shot("4-prepared")
        if app.webViews.buttons["Cast Spells"].exists { tap("Cast Spells") }
        tap("CAST"); shot("5-cast")
        if app.webViews.buttons["Active Spells"].exists { tap("Active Spells") }
        XCTAssertTrue(text("1 hour").waitForExistence(timeout: 10)); shot("6-active")
        app.terminate(); app.launch()
        XCTAssertTrue(text("Valorin").waitForExistence(timeout: 20), "character lost after restart")
        if app.webViews.buttons["Active Spells"].exists { tap("Active Spells") }
        XCTAssertTrue(text("1 hour").waitForExistence(timeout: 10), "active spell lost after restart"); shot("7-after-restart")
        tap("Menu"); tap("Export all characters")
        sleep(4); shot("8-export")
    }
}
