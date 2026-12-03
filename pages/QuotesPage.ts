
import { expect, type Locator, type Page } from '@playwright/test';
import type { LocatorConfig } from '../utils/LocatorConfig.js';
import { SelfHealingActions } from '../utils/SelfHealingActions.js';

export class QuotesPage {
    private readonly page: Page;
    private readonly actions: SelfHealingActions;

    constructor(page: Page) {
        this.page = page;
        this.actions = new SelfHealingActions(page);
    }

    // =========================================================
    // SELF-HEALING LOCATOR HELPER
    // =========================================================

    private async getElement(
        key: string,
        primary: LocatorConfig,
        fallbacks: LocatorConfig[] = []
    ): Promise<Locator> {
        return await this.actions.getLocator(key, primary, fallbacks);
    }

    private escapeRegExp(value: string): string {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // =========================================================
    // FAMILY MEMBER CARD HELPER
    // =========================================================

    private getFamilyMemberType(index: number): string {
        const memberTypes: Record<number, string> = {
            1: 'Spouse',
            2: 'Child',
            3: 'Parent / Parent-in-Law',
            4: 'Extended Family'
        };

        const memberType = memberTypes[index];

        if (!memberType) {
            throw new Error(
                `Invalid family member index: ${index}`
            );
        }

        return memberType;
    }

    private getFamilyMemberCard(memberType: string): Locator {
        return this.page
            .locator('div.rounded-md.border.p-3')
            .filter({
                has: this.page.locator('span.text-sm.font-medium', {
                    hasText: new RegExp(
                        `^\\s*${this.escapeRegExp(memberType)}\\s*$`
                    )
                })
            });
    }
    // =========================================================
    // COMMON DATE PICKER METHOD - LONG TERM INSURANCE
    // =========================================================

    private async selectDateFromCalendar(
        labelText: string,
        dateValue: string,
        scope: Page | Locator = this.page
    ): Promise<void> {
        console.log(`DATE: Starting ${labelText} - ${dateValue}`);

        // 1. Validate YYYY-MM-DD format
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
            throw new Error(
                `Invalid date format: ${dateValue}. Expected YYYY-MM-DD`
            );
        }

        const [year, month, day] = dateValue.split('-');

        const numericYear = Number(year);
        const numericMonth = Number(month);
        const numericDay = Number(day);

        const validationDate = new Date(
            Date.UTC(numericYear, numericMonth - 1, numericDay)
        );

        if (
            validationDate.getUTCFullYear() !== numericYear ||
            validationDate.getUTCMonth() !== numericMonth - 1 ||
            validationDate.getUTCDate() !== numericDay
        ) {
            throw new Error(`Invalid calendar date: ${dateValue}`);
        }

        const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ];

        const monthName = monthNames[numericMonth - 1];

        // 2. Locate the correct Date of Birth label
        const label = scope
            .locator('label')
            .filter({
                hasText: new RegExp(
                    `^\\s*${this.escapeRegExp(labelText)}\\s*\\*?\\s*$`,
                    'i'
                )
            })
            .first();

        await label.waitFor({
            state: 'visible',
            timeout: 15000
        });

        // 3. Locate the visible calendar trigger
        const fieldContainer = label.locator('xpath=..');

        const trigger = fieldContainer.locator(
            '[role="button"][aria-haspopup="dialog"]'
        );

        await trigger.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await trigger.scrollIntoViewIfNeeded();

        // Hidden input is used only for final verification
        const hiddenDateInput = fieldContainer.locator(
            'input[type="date"]'
        );

        await expect(hiddenDateInput).toHaveCount(1);

        // 4. Read calendar dialog ID
        const popupId = await trigger.getAttribute('aria-controls');

        if (!popupId) {
            throw new Error(
                `${labelText}: Calendar trigger is missing aria-controls`
            );
        }

        // 5. Open calendar
        await trigger.click();

        console.log(`DATE: ${labelText} calendar opened`);

        const calendar = this.page.locator(
            `[role="dialog"][id="${popupId}"]`
        );

        await calendar.waitFor({
            state: 'visible',
            timeout: 15000
        });

        // 6. Locate Month and Year selectors
        const monthList = calendar.locator(
            'div[role="listbox"][aria-label="Month"]'
        );

        const yearList = calendar.locator(
            'div[role="listbox"][aria-label="Year"]'
        );

        await monthList.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await yearList.waitFor({
            state: 'visible',
            timeout: 15000
        });

        console.log('DATE: Month/year selector detected');

        // 7. Select target year
        const yearOption = yearList.getByRole('option', {
            name: year,
            exact: true
        });

        let yearFound = false;

        const MAX_YEAR_NAVIGATION_ATTEMPTS = 100;

        for (
            let attempt = 0;
            attempt < MAX_YEAR_NAVIGATION_ATTEMPTS;
            attempt++
        ) {
            if (await yearOption.isVisible().catch(() => false)) {
                yearFound = true;
                break;
            }

            const currentYearOptions =
                await yearList.getByRole('option').allTextContents();

            const years = currentYearOptions
                .map(value => Number(value.trim()))
                .filter(value => Number.isFinite(value));

            if (years.length === 0) {
                throw new Error(
                    'DATE: Unable to read the available calendar years.'
                );
            }

            const minimumYear = Math.min(...years);
            const maximumYear = Math.max(...years);

            let navigationButton: Locator;

            if (numericYear < minimumYear) {
                navigationButton = yearList.getByRole('button', {
                    name: 'Previous year',
                    exact: true
                });
            } else if (numericYear > maximumYear) {
                navigationButton = yearList.getByRole('button', {
                    name: 'Next year',
                    exact: true
                });
            } else {
                break;
            }

            const previousRange = currentYearOptions
                .map(value => value.trim())
                .join('|');

            await navigationButton.waitFor({
                state: 'visible',
                timeout: 10000
            });

            await navigationButton.click();

            // Wait until the year options change
            await this.page.waitForFunction(
                ({ popupId, previousRange }) => {
                    const dialog = document.querySelector(
                        `[role="dialog"][id="${popupId}"]`
                    );

                    const list = dialog?.querySelector(
                        'div[role="listbox"][aria-label="Year"]'
                    );

                    const options = Array.from(
                        list?.querySelectorAll('[role="option"]') ?? []
                    ).map(element => element.textContent?.trim() ?? '');

                    return (
                        options.length > 0 &&
                        options.join('|') !== previousRange
                    );
                },
                {
                    popupId,
                    previousRange
                },
                {
                    timeout: 5000
                }
            );

            console.log(
                `DATE: Year navigation attempt ${attempt + 1}`
            );
        }

        yearFound = await yearOption.isVisible().catch(() => false);

        if (!yearFound) {
            throw new Error(
                `DATE: Target year ${year} was not found in the calendar.`
            );
        }

        await yearOption.click();

        console.log(`DATE: Year selected - ${year}`);

        // 8. Select target month
        const monthOption = monthList.getByRole('option', {
            name: monthName,
            exact: true
        });

        await monthOption.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await monthOption.click();

        console.log(`DATE: Month selected - ${monthName}`);

        // 9. Switch to day view
        const chooseDayButton = calendar.getByRole('button', {
            name: 'Choose day',
            exact: true
        });

        if (await chooseDayButton.isVisible().catch(() => false)) {
            await chooseDayButton.click();
        }

        // 10. Select the exact date
        const exactDateButton = calendar.locator(
            `button[data-day="${dateValue}"]`
        );

        await exactDateButton.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await exactDateButton.click();

        // 11. Verify the selected date using the hidden input
        await expect(hiddenDateInput).toHaveValue(dateValue, {
            timeout: 10000
        });

        console.log(
            `DATE: ${labelText} selected successfully - ${dateValue}`
        );

        console.log(`DATE: Completed ${labelText}`);
    }

    // =========================================================
    // COMMON ACTION METHODS
    // =========================================================

    private async clickElement(
        key: string,
        primary: LocatorConfig,
        fallbacks: LocatorConfig[] = []
    ): Promise<void> {
        const element = await this.getElement(key, primary, fallbacks);

        await element.waitFor({ state: 'visible', timeout: 15000 });
        await element.scrollIntoViewIfNeeded();
        await element.click();
    }

    private async fillElement(
        key: string,
        primary: LocatorConfig,
        value: string,
        fallbacks: LocatorConfig[] = []
    ): Promise<void> {
        const element = await this.getElement(key, primary, fallbacks);

        await element.waitFor({ state: 'visible', timeout: 15000 });
        await element.fill(value);

        await expect(element).toHaveValue(value);
    }

    private async selectDropdown(
        key: string,
        dropdown: Locator,
        optionName: string
    ): Promise<void> {
        await dropdown.waitFor({ state: 'visible', timeout: 15000 });
        await dropdown.click();

        const option = await this.getElement(
            `${key}.option.${optionName.replace(/\s+/g, '_')}`,
            {
                type: 'role',
                role: 'option',
                name: optionName
            },
            [
                {
                    type: 'text',
                    value: optionName
                }
            ]
        );

        await option.waitFor({ state: 'visible', timeout: 15000 });
        await option.click();
    }

    async clickNext(): Promise<void> {
        await this.clickElement(
            'quotes.wizard.next',
            {
                type: 'role',
                role: 'button',
                name: 'Next'
            }
        );
    }

    private async clickPrevious(): Promise<void> {
        await this.clickElement(
            'quotes.wizard.previous',
            {
                type: 'role',
                role: 'button',
                name: 'Previous'
            }
        );
    }

    // =========================================================
    // NAVIGATION
    // =========================================================

    async navigateToQuotes(): Promise<void> {
        const policyManagement = this.page.getByRole('button', {
            name: 'Policy Management',
            exact: true
        });

        await expect(policyManagement).toBeVisible({ timeout: 15000 });

        const isExpanded = await policyManagement.getAttribute(
            'aria-expanded'
        );

        if (isExpanded !== 'true') {
            await policyManagement.click();
        }

        await this.clickElement(
            'quotes.navigation.quotes',
            {
                type: 'role',
                role: 'link',
                name: 'Quotes'
            },
            [
                {
                    type: 'css',
                    value: 'a[href="/screens/quotes"]'
                }
            ]
        );

        await expect(
            this.page.getByRole('heading', {
                name: 'Quotes',
                exact: true
            })
        ).toBeVisible({ timeout: 15000 });

        console.log('Navigated to Quotes');
    }

    // =========================================================
    // QUOTES LIST
    // =========================================================

    async verifyQuotesList(): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                name: 'Quotes',
                exact: true
            })
        ).toBeVisible({ timeout: 15000 });

        const headers = [
            'Quote ID',
            'Policyholder',
            'Product',
            'Premium',
            'Status',
            'Created Date',
            'Valid Until',
            'Actions'
        ];

        for (const header of headers) {
            await expect(
                this.page.getByRole('columnheader', {
                    name: header,
                    exact: true
                })
            ).toBeVisible();
        }
    }

    async clickNewQuote(): Promise<void> {
        await this.clickElement(
            'quotes.list.newQuote',
            {
                type: 'role',
                role: 'button',
                name: 'New Quote'
            },
            [
                {
                    type: 'css',
                    value: 'a[href="/screens/quote-details/new"]'
                }
            ]
        );

        await expect(
            this.page.getByRole('heading', {
                name: 'Select Policyholder/Lead'
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // STEP 1: POLICYHOLDER
    // =========================================================

    async selectPolicyholder(policyholder: string): Promise<void> {
        const input = await this.getElement(
            'quotes.policyholder.search',
            {
                type: 'css',
                value: '#customer'
            },
            [
                {
                    type: 'placeholder',
                    value: 'Select or search a policyholder/lead'
                }
            ]
        );

        await input.waitFor({ state: 'visible', timeout: 15000 });

        await input.click();
        await input.clear();

        await input.pressSequentially(policyholder, {
            delay: 150
        });

        const suggestionName = this.page
            .locator('span.font-medium')
            .filter({
                hasText: new RegExp(
                    `^\\s*${this.escapeRegExp(policyholder)}\\s*$`
                )
            });

        await suggestionName.waitFor({
            state: 'visible',
            timeout: 45000
        });

        const suggestion = suggestionName.locator('xpath=../..');

        await expect(suggestion).toBeVisible();
        await suggestion.click();

        await expect(input).toHaveValue(policyholder);

        console.log(
            `Policyholder/Lead selected successfully: ${policyholder}`
        );
    }

    async verifyPolicyholderSelected(policyholder: string): Promise<void> {
        const input = await this.getElement(
            'quotes.policyholder.search',
            {
                type: 'css',
                value: '#customer'
            },
            [
                {
                    type: 'placeholder',
                    value: 'Select or search a policyholder/lead'
                }
            ]
        );

        await expect(input).toHaveValue(policyholder);

        console.log(
            `Verified selected Policyholder/Lead: ${policyholder}`
        );
    }

    // =========================================================
    // STEP 2: PRODUCT CATEGORY
    // =========================================================

    async selectProductCategory(
        mainCategory: string,
        subCategory: string,
        productGroup: string
    ): Promise<void> {
        const mainDropdown = await this.getElement(
            'quotes.category.mainCategory',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[1]'
            }
        );

        await this.selectDropdown(
            'quotes.category.mainCategory',
            mainDropdown,
            mainCategory
        );

        const subDropdown = await this.getElement(
            'quotes.category.subCategory',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[2]'
            }
        );

        await this.selectDropdown(
            'quotes.category.subCategory',
            subDropdown,
            subCategory
        );

        const groupDropdown = await this.getElement(
            'quotes.category.productGroup',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[3]'
            }
        );

        await this.selectDropdown(
            'quotes.category.productGroup',
            groupDropdown,
            productGroup
        );
    }

    async clickNextFromProductCategory(): Promise<void> {
        await this.clickNext();

        await expect(
            this.page.getByRole('heading', {
                name: 'Product Details'
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // STEP 3: PRODUCT DETAILS
    // =========================================================

    async selectUnderwriter(underwriter: string): Promise<void> {
        const dropdown = await this.getElement(
            'quotes.productDetails.underwriter',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[1]'
            }
        );

        await this.selectDropdown(
            'quotes.productDetails.underwriter',
            dropdown,
            underwriter
        );
    }


    // =========================================================
    // SHORT TERM PRODUCT SELECTION
    // =========================================================

    async selectShortTermProduct(
        product: string,
        description: string
    ): Promise<void> {

        const productCard = this.page
            .locator('div.border.rounded-lg.cursor-pointer')
            .filter({
                has: this.page.locator('h4[title]').filter({
                    hasText: new RegExp(
                        `^\\s*${this.escapeRegExp(product.trim())}\\s*$`
                    )
                })
            })
            .filter({
                has: this.page.locator('p.line-clamp-2').filter({
                    hasText: new RegExp(
                        `^\\s*${this.escapeRegExp(description.trim())}\\s*$`
                    )
                })
            });

        await expect(productCard).toHaveCount(1, {
            timeout: 10000
        });

        await productCard.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await productCard.scrollIntoViewIfNeeded();
        await productCard.click();

        console.log(
            `Short Term Product selected successfully: ${product} - ${description}`
        );
    }

    // =========================================================
    // LONG TERM PRODUCT SELECTION
    // =========================================================


    async selectLongTermProduct(
        product: string
    ): Promise<void> {

        const productHeading = this.page.locator('h4[title]').filter({
            has: this.page.locator('xpath=.')
        }).filter({
            hasText: product.trim()
        });

        await expect(productHeading).toHaveCount(1, {
            timeout: 10000
        });

        const productCard = this.page
            .locator('div.border.rounded-lg.cursor-pointer')
            .filter({
                has: productHeading
            });

        await expect(productCard).toHaveCount(1, {
            timeout: 10000
        });

        await productCard.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await productCard.scrollIntoViewIfNeeded();
        await productCard.click();

        console.log(
            `Long Term Product selected successfully: ${product}`
        );
    }


    async addCoverage(): Promise<void> {
        await this.clickElement(
            'quotes.productDetails.addCoverage',
            {
                type: 'role',
                role: 'button',
                name: 'Add Coverage'
            }
        );
    }


    async selectCoverage(coverage: string): Promise<void> {
        const coverageRow = this.page
            .locator('table tbody tr')
            .filter({
                has: this.page.getByPlaceholder('Description')
            });

        await expect(coverageRow).toHaveCount(1, {
            timeout: 10000
        });

        const coverageDropdown = coverageRow.locator(
            'button[role="combobox"]'
        );

        await expect(coverageDropdown).toBeVisible({
            timeout: 10000
        });

        await coverageDropdown.click();

        const option = this.page.getByRole('option', {
            name: coverage,
            exact: true
        });

        await expect(option).toBeVisible({
            timeout: 10000
        });

        await option.click();

        await expect(coverageDropdown).toContainText(coverage);

        console.log(
            `Coverage selected successfully: ${coverage}`
        );
    }


    async enterCoverageDescription(description: string): Promise<void> {
        await this.fillElement(
            'quotes.productDetails.coverageDescription',
            {
                type: 'placeholder',
                value: 'Description'
            },
            description
        );
    }

    async enterSumInsured(sumInsured: string): Promise<void> {
        await this.fillElement(
            'quotes.productDetails.sumInsured',
            {
                type: 'placeholder',
                value: 'Sum insured'
            },
            sumInsured
        );
    }

    async verifyCoverageAdded(coverage: string): Promise<void> {
        await expect(
            this.page.getByText(coverage, { exact: true })
        ).toBeVisible({ timeout: 15000 });
    }

    async clickNextFromProductDetails(): Promise<void> {
        await this.clickNext();

        const additionalBenefitsHeading = this.page.getByRole('heading', {
            name: 'Additional Benefits'
        });

        await expect(additionalBenefitsHeading).toBeVisible({
            timeout: 15000
        });
    }

    // =========================================================
    // STEP 4: ADDITIONAL BENEFITS - SHORT TERM
    // =========================================================

    async selectAdditionalBenefit(benefit: string): Promise<void> {
        const benefitText = await this.getElement(
            `quotes.additionalBenefits.${benefit.replace(/\s+/g, '_')}`,
            {
                type: 'text',
                value: benefit
            }
        );

        await benefitText.waitFor({ state: 'visible', timeout: 15000 });

        const checkbox = benefitText.locator(
            'xpath=ancestor::*[.//input[@type="checkbox"]][1]'
        ).locator('input[type="checkbox"]');

        if (await checkbox.count() > 0) {
            await checkbox.check();
        } else {
            await benefitText.click();
        }
    }

    async addCustomBenefit(): Promise<void> {
        await this.clickElement(
            'quotes.additionalBenefits.addCustomBenefit',
            {
                type: 'role',
                role: 'button',
                name: 'Add Custom Benefit'
            }
        );
    }

    async enterCustomBenefit(
        index: number,
        name: string,
        description: string,
        conditions: string
    ): Promise<void> {
        await this.fillElement(
            `quotes.additionalBenefits.customBenefit${index}.name`,
            {
                type: 'placeholder',
                value: 'Benefit name'
            },
            name
        );

        await this.fillElement(
            `quotes.additionalBenefits.customBenefit${index}.description`,
            {
                type: 'placeholder',
                value: 'Benefit description'
            },
            description,
            [
                {
                    type: 'css',
                    value: 'textarea[placeholder="Benefit description"]'
                }
            ]
        );

        await this.fillElement(
            `quotes.additionalBenefits.customBenefit${index}.conditions`,
            {
                type: 'placeholder',
                value: 'Benefit conditions'
            },
            conditions
        );

        console.log(`Entered Custom Benefit ${index}`);
    }

    async clickNextFromAdditionalBenefits(): Promise<void> {
        await this.clickNext();

        await expect(
            this.page.getByRole('heading', {
                name: 'Payment Settings'
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // STEP 5: PAYMENT SETTINGS
    // =========================================================

    // LONG TERM PAYMENT FREQUENCY - EXISTING METHOD
    async selectPaymentFrequency(frequency: string): Promise<void> {
        const frequencyLabel = this.page.locator('label').filter({
            hasText: /^\s*Payment Frequency\s*$/
        });

        await expect(frequencyLabel).toHaveCount(1, {
            timeout: 10000
        });

        const dropdown = frequencyLabel.locator(
            'xpath=following-sibling::button[@role="combobox"]'
        );

        await expect(dropdown).toBeVisible({
            timeout: 10000
        });

        await dropdown.click();

        const option = this.page.getByRole('option', {
            name: frequency,
            exact: true
        });

        await expect(option).toBeVisible({
            timeout: 10000
        });

        await option.click();

        await expect(dropdown).toContainText(frequency);

        console.log(
            `Payment Frequency selected successfully: ${frequency}`
        );
    }

    // SHORT TERM PAYMENT FREQUENCY - NEW METHOD
    async selectShortTermPaymentFrequency(
        frequency: string
    ): Promise<void> {

        const frequencyLabel = this.page.locator(
            'label[for="paymentFrequency"]'
        );

        await expect(frequencyLabel).toBeVisible({
            timeout: 10000
        });

        const dropdown = frequencyLabel.locator(
            'xpath=following-sibling::button[@role="combobox"]'
        );

        await expect(dropdown).toBeVisible({
            timeout: 10000
        });

        await dropdown.click();

        const option = this.page.getByRole('option', {
            name: frequency,
            exact: true
        });

        await expect(option).toBeVisible({
            timeout: 10000
        });

        await option.click();

        await expect(dropdown).toContainText(frequency);

        console.log(
            `Short Term Payment Frequency selected successfully: ${frequency}`
        );
    }

    async selectCurrency(currency: string): Promise<void> {
        const dropdown = await this.getElement(
            'quotes.payment.currency',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[2]'
            }
        );

        await this.selectDropdown(
            'quotes.payment.currency',
            dropdown,
            currency
        );
    }


    // =========================================================
    // STEP 6: LONG TERM - FUNERAL COVER
    // =========================================================

    async enterPrincipalDateOfBirth(date: string): Promise<void> {
        await this.selectDateFromCalendar(
            'Date of Birth',
            date
        );

        console.log(
            `Principal Member Date of Birth selected successfully: ${date}`
        );
    }

    async selectFuneralBenefitOption(option: string): Promise<void> {
        const dropdown = await this.getElement(
            'quotes.funeralCover.principal.benefitOption',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[1]'
            }
        );

        await this.selectDropdown(
            'quotes.funeralCover.principal.benefitOption',
            dropdown,
            option
        );
    }

    async selectPremiumBasis(basis: string): Promise<void> {
        const dropdown = await this.getElement(
            'quotes.funeralCover.principal.premiumBasis',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[2]'
            }
        );

        await this.selectDropdown(
            'quotes.funeralCover.principal.premiumBasis',
            dropdown,
            basis
        );
    }

    async addFamilyMember(memberType: string): Promise<void> {
        await this.clickElement(
            `quotes.funeralCover.addMember.${memberType.replace(/\s+/g, '_')}`,
            {
                type: 'role',
                role: 'button',
                name: memberType
            }
        );
    }

    // =========================================================
    // FAMILY MEMBER FULL NAME
    // =========================================================

    async enterFamilyMemberName(
        index: number,
        fullName: string
    ): Promise<void> {
        const memberType = this.getFamilyMemberType(index);
        const memberCard = this.getFamilyMemberCard(memberType);

        await expect(memberCard).toHaveCount(1, {
            timeout: 10000
        });

        const nameInput = memberCard.locator(
            'input[maxlength="100"]'
        );

        await expect(nameInput).toBeVisible();

        await nameInput.fill(fullName);

        await expect(nameInput).toHaveValue(fullName);

        console.log(
            `${memberType} Full Name entered successfully: ${fullName}`
        );
    }

    // =========================================================
    // FAMILY MEMBER RELATIONSHIP
    // =========================================================

    async selectFamilyMemberRelationship(
        memberType: string,
        relationship: string
    ): Promise<void> {
        const memberCard = this.getFamilyMemberCard(memberType);

        await expect(memberCard).toHaveCount(1, {
            timeout: 10000
        });

        const relationshipDropdown = memberCard
            .locator('button[role="combobox"]')
            .first();

        await relationshipDropdown.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await relationshipDropdown.click();

        const option = await this.getElement(
            `quotes.funeralCover.${memberType.replace(/\s+/g, '_')}.relationship.option.${relationship.replace(/\s+/g, '_')}`,
            {
                type: 'role',
                role: 'option',
                name: relationship
            },
            [
                {
                    type: 'text',
                    value: relationship
                }
            ]
        );

        await option.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await option.click();

        console.log(
            `${memberType} relationship selected successfully: ${relationship}`
        );
    }

    // =========================================================
    // FAMILY MEMBER DATE OF BIRTH
    // =========================================================

    async enterFamilyMemberDateOfBirth(
        index: number,
        date: string
    ): Promise<void> {
        const memberType = this.getFamilyMemberType(index);
        const memberCard = this.getFamilyMemberCard(memberType);

        await expect(memberCard).toHaveCount(1, {
            timeout: 10000
        });

        await this.selectDateFromCalendar(
            'Date of Birth',
            date,
            memberCard
        );

        console.log(
            `${memberType} Date of Birth selected successfully: ${date}`
        );
    }

    // =========================================================
    // FAMILY MEMBER COVER OPTION
    // =========================================================

    async selectFamilyMemberCoverOption(
        dropdownIndex: number,
        coverOption: string
    ): Promise<void> {
        const memberType =
            dropdownIndex === 6
                ? 'Parent / Parent-in-Law'
                : dropdownIndex === 7
                    ? 'Extended Family'
                    : '';

        if (!memberType) {
            throw new Error(
                `Invalid family member cover option index: ${dropdownIndex}`
            );
        }

        const memberCard = this.getFamilyMemberCard(memberType);

        await expect(memberCard).toHaveCount(1, {
            timeout: 10000
        });

        const dropdown = memberCard
            .locator('button[role="combobox"]')
            .nth(1);

        await this.selectDropdown(
            `quotes.funeralCover.${memberType.replace(/\s+/g, '_')}.coverOption`,
            dropdown,
            coverOption
        );
    }

    // =========================================================
    // CHILD CHECKBOXES
    // =========================================================

    private async setChildCheckbox(
        checkboxIndex: number,
        checkboxName: string
    ): Promise<void> {
        const childCard = this.getFamilyMemberCard('Child');

        await expect(childCard).toHaveCount(1, {
            timeout: 10000
        });

        const checkboxes = childCard.locator(
            'button[role="checkbox"]'
        );

        await expect(checkboxes).toHaveCount(2, {
            timeout: 10000
        });

        const checkbox = checkboxes.nth(checkboxIndex);

        await checkbox.waitFor({
            state: 'visible',
            timeout: 10000
        });

        const checkedState = await checkbox.getAttribute(
            'aria-checked'
        );

        if (checkedState !== 'true') {
            await checkbox.click();
        }

        await expect(checkbox).toHaveAttribute(
            'aria-checked',
            'true'
        );

        console.log(
            `Child ${checkboxName} checkbox selected successfully`
        );
    }

    async selectChildStudentStatus(): Promise<void> {
        await this.setChildCheckbox(
            0,
            'Full-time student'
        );
    }

    async selectChildPermanentlyDisabled(): Promise<void> {
        await this.setChildCheckbox(
            1,
            'Permanently disabled'
        );
    }


    // =========================================================
    // OPTIONAL FUNERAL BENEFITS
    // =========================================================

    async selectOptionalFuneralBenefit(
        benefit: string,
        member: string
    ): Promise<void> {
        const normalizedBenefit = benefit.trim();
        const normalizedMember = member.trim();

        // Locate the specific benefit card
        const benefitCard = this.page
            .locator('div.rounded-md.border.p-3')
            .filter({
                has: this.page.locator('span.font-medium', {
                    hasText: new RegExp(
                        `^\\s*${this.escapeRegExp(normalizedBenefit)}\\s*$`
                    )
                })
            });

        await expect(benefitCard).toHaveCount(1, {
            timeout: 15000
        });

        await expect(benefitCard).toBeVisible();

        // Locate the label containing the member name
        const memberLabel = benefitCard
            .locator('label')
            .filter({
                hasText: normalizedMember
            });

        await expect(memberLabel).toHaveCount(1, {
            timeout: 10000
        });

        // Locate the checkbox button inside that label
        const checkbox = memberLabel.locator(
            'button[role="checkbox"]'
        );

        await expect(checkbox).toHaveCount(1, {
            timeout: 10000
        });

        await expect(checkbox).toBeVisible();

        // Select only if it is not already checked
        const isChecked = await checkbox.getAttribute('aria-checked');

        if (isChecked !== 'true') {
            await checkbox.click();
        }

        await expect(checkbox).toHaveAttribute(
            'aria-checked',
            'true'
        );

        console.log(
            `${normalizedBenefit} selected successfully for ${normalizedMember}`
        );
    }
    async clickNextFromFuneralCover(): Promise<void> {
        await this.clickNext();

        await expect(
            this.page.getByRole('heading', {
                name: 'Review & Calculate Premium'
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // STEP 7: REVIEW & CALCULATE PREMIUM
    // =========================================================

    async enterCoverageRate(rate: string): Promise<void> {
        const rateInput = await this.getElement(
            'quotes.review.coverageRate',
            {
                type: 'css',
                value: 'tbody input[type="number"][max="100"]'
            }
        );

        await rateInput.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await rateInput.scrollIntoViewIfNeeded();
        await rateInput.fill(rate);

        await expect(rateInput).toHaveValue(rate);

        console.log(`Coverage Rate entered successfully: ${rate}`);
    }

    async enterOverallRate(rate: string): Promise<void> {
        const overallRateInput = await this.getElement(
            'quotes.review.overallRate',
            {
                type: 'css',
                value: 'input[type="number"][max="100"]:not(tbody input)'
            }
        );

        await overallRateInput.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await overallRateInput.scrollIntoViewIfNeeded();
        await overallRateInput.fill(rate);

        await expect(overallRateInput).toHaveValue(rate);

        console.log(`Overall Rate entered successfully: ${rate}`);
    }

    async clickCalculatePremium(): Promise<void> {
        await this.clickElement(
            'quotes.review.calculatePremium',
            {
                type: 'role',
                role: 'button',
                name: 'Calculate Premium'
            }
        );
    }

    async verifyPremiumCalculated(): Promise<void> {
        await expect(
            this.page.getByText('Total Monthly Premium')
        ).toBeVisible({ timeout: 15000 });
    }

    async verifyReviewDetails(): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                name: 'Review & Calculate Premium'
            })
        ).toBeVisible({ timeout: 15000 });

        await expect(
            this.page.getByText('Quote Details', { exact: true })
        ).toBeVisible();
    }



    async clickCreateQuote(): Promise<void> {
        await this.clickElement(
            'quotes.review.createQuote',
            {
                type: 'role',
                role: 'button',
                name: 'Create Quote'
            }
        );

        // Wait until the application navigates to the Quotes list.
        await expect(this.page).toHaveURL(
            /\/screens\/quotes$/,
            { timeout: 30000 }
        );

        // Verify that the Quotes list page is available.
        await expect(
            this.page.getByRole('button', {
                name: 'New Quote',
                exact: true
            })
        ).toBeVisible({ timeout: 30000 });

        console.log(
            'Short Term Quote created successfully. Quotes list displayed.'
        );
    }

    async verifyLongTermReviewDetails(): Promise<void> {
        // Verify Review page heading
        await expect(
            this.page.getByRole('heading', {
                name: 'Review & Calculate Premium',
                exact: true
            })
        ).toBeVisible({ timeout: 15000 });

        // Locate the Quote Details card
        const quoteDetailsHeading = this.page.getByText(
            'Quote Details',
            { exact: true }
        );

        await expect(quoteDetailsHeading).toBeVisible();

        const quoteDetailsCard = quoteDetailsHeading.locator(
            'xpath=ancestor::div[contains(@class,"rounded-xl")][1]'
        );

        // Verify quote information labels
        const quoteLabels = [
            'Policyholder:',
            'Product Category:',
            'Underwriter:',
            'Product:',
            'Policy Period:',
            'Beneficiaries:'
        ];

        for (const label of quoteLabels) {
            await expect(
                quoteDetailsCard.getByText(label, {
                    exact: true
                })
            ).toBeVisible();
        }

        // Verify premium information
        await expect(
            this.page.getByText('Total Monthly Premium', {
                exact: true
            })
        ).toBeVisible();

        await expect(
            this.page.getByText('Monthly Premium', {
                exact: true
            })
        ).toBeVisible();

        console.log(
            'Long Term Quote Review details verified successfully'
        );
    }


    // =========================================================
    // VERIFY CREATED QUOTE
    // =========================================================

    async verifyCreatedQuote(policyholder: string): Promise<void> {
        const createdRow = this.page
            .locator('table tbody tr')
            .filter({
                hasText: policyholder
            });

        await expect(createdRow.first()).toBeVisible({
            timeout: 20000
        });

        console.log(
            `Successfully verified quote for: ${policyholder}`
        );
    }

    // =========================================================
    // EDIT QUOTE
    // =========================================================

    async clickEditQuote(policyholder: string): Promise<void> {
        const createdRow = this.page
            .locator('table tbody tr')
            .filter({
                hasText: policyholder
            });

        await expect(createdRow.first()).toBeVisible({
            timeout: 15000
        });

        await createdRow.first().getByRole('button', {
            name: 'Edit quote'
        }).click();

        await expect(
            this.page.getByRole('heading', {
                name: 'Edit Quote'
            })
        ).toBeVisible({ timeout: 15000 });

        console.log('Opened Edit Quote page');
    }

    async verifyEditQuotePage(): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                name: 'Edit Quote'
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // DOWNLOAD QUOTE
    // =========================================================

    async downloadQuote(policyholder: string): Promise<void> {
        const createdRow = this.page
            .locator('table tbody tr')
            .filter({
                hasText: policyholder
            });

        await expect(createdRow.first()).toBeVisible({
            timeout: 15000
        });

        const downloadPromise = this.page.waitForEvent('download');

        await createdRow.first().getByRole('button', {
            name: 'Download quote Word document'
        }).click();

        const download = await downloadPromise;

        expect(download.suggestedFilename()).toBeTruthy();

        console.log(
            `Quote downloaded: ${download.suggestedFilename()}`
        );
    }

    // =========================================================
    // BACK TO LIST
    // =========================================================

    async clickBackToList(): Promise<void> {
        await this.clickElement(
            'quotes.backToList',
            {
                type: 'role',
                role: 'button',
                name: 'Back to List'
            },
            [
                {
                    type: 'css',
                    value: 'a[href="/screens/quotes"]'
                }
            ]
        );

        await expect(
            this.page.getByRole('heading', {
                name: 'Quotes',
                exact: true
            })
        ).toBeVisible({ timeout: 15000 });
    }

    // =========================================================
    // LOGOUT
    // =========================================================

    async logout(): Promise<void> {
        await this.clickElement(
            'quotes.logout.accountMenu',
            {
                type: 'role',
                role: 'button',
                name: 'Account menu'
            },
            [
                {
                    type: 'css',
                    value: 'button[aria-label="Account menu"]'
                }
            ]
        );

        await this.clickElement(
            'quotes.logout.signOut',
            {
                type: 'role',
                role: 'menuitem',
                name: 'Sign out'
            }
        );

        await expect(
            this.page.getByRole('button', {
                name: 'Login'
            })
        ).toBeVisible({ timeout: 15000 });

        console.log('Logged out successfully');
    }
}
