
import { expect, type Locator, type Page } from '@playwright/test';
import type { LocatorConfig } from '../utils/LocatorConfig.js';
import { SelfHealingActions } from '../utils/SelfHealingActions.js';

export interface TaxConfigurationDetails {
    taxCode: string;
    taxRate: string;
    underwriter: string;
    product: string;
    effectiveFrom: string;
    effectiveTo: string;
    status: string;
    description: string;
}

export class TaxConfigurationPage {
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

    // =========================================================
    // NAVIGATION
    // =========================================================

    async navigateToTaxConfiguration(): Promise<void> {
        // Administration menu
        const administrationButton = this.page.getByRole('button', {
            name: 'Administration',
            exact: true
        });

        await expect(administrationButton).toBeVisible({
            timeout: 15000
        });

        // Expand only when it is currently collapsed
        const isExpanded = await administrationButton.getAttribute(
            'aria-expanded'
        );

        if (isExpanded !== 'true') {
            await administrationButton.click();
        }

        await expect(administrationButton).toHaveAttribute(
            'aria-expanded',
            'true'
        );

        console.log('Administration menu expanded');

        // Tax Configuration submenu
        await this.clickElement(
            'taxConfiguration.navigation.taxConfiguration',
            {
                type: 'role',
                role: 'link',
                name: 'Tax Configuration'
            },
            [
                {
                    type: 'css',
                    value: 'a[href="/screens/tax-configurations"]'
                }
            ]
        );

        await expect(
            this.page.getByRole('heading', {
                name: 'Tax Configuration'
            })
        ).toBeVisible({ timeout: 15000 });

        console.log('Navigated to Tax Configuration');
    }

    // =========================================================
    // TAX CONFIGURATION LIST
    // =========================================================

    async verifyTaxConfigurationList(): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                name: 'Tax Configuration'
            })
        ).toBeVisible();

        const headers = [
            'Tax Code',
            'Rate',
            'Level',
            'Underwriter',
            'Product',
            'Effective From',
            'Effective To',
            'Status'
        ];

        for (const header of headers) {
            await expect(
                this.page.getByRole('columnheader', {
                    name: header
                })
            ).toBeVisible();
        }
    }

    async clickNewTaxConfiguration(): Promise<void> {
        await this.clickElement(
            'taxConfiguration.list.newTaxConfiguration',
            {
                type: 'role',
                role: 'button',
                name: 'New Tax Configuration'
            }
        );

        await expect(
            this.page.getByRole('heading', {
                name: 'New Tax Configuration'
            })
        ).toBeVisible();
    }

    // =========================================================
    // DROPDOWN SELECTION
    // =========================================================

    private async selectDropdown(
        key: string,
        dropdown: Locator,
        optionName: string
    ): Promise<void> {
        await dropdown.waitFor({
            state: 'visible',
            timeout: 15000
        });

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

        await option.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await option.click();
    }

    // =========================================================
    // CUSTOM CALENDAR DATE SELECTION
    // =========================================================

    async selectDateFromCalendar(
        labelText: string,
        dateValue: string
    ): Promise<void> {
        console.log(`DATE: Starting ${labelText} - ${dateValue}`);

        // 1. Validate date format
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
            throw new Error(
                `Invalid date format: ${dateValue}. Expected YYYY-MM-DD`
            );
        }

        const [yearString, monthString, dayString] = dateValue.split('-');

        const targetYear = Number(yearString);
        const targetMonth = Number(monthString);
        const targetDay = Number(dayString);

        // 2. Validate that the date is a real calendar date
        const validationDate = new Date(
            targetYear,
            targetMonth - 1,
            targetDay
        );

        if (
            validationDate.getFullYear() !== targetYear ||
            validationDate.getMonth() !== targetMonth - 1 ||
            validationDate.getDate() !== targetDay
        ) {
            throw new Error(`Invalid calendar date: ${dateValue}`);
        }

        const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr',
            'May', 'Jun', 'Jul', 'Aug',
            'Sep', 'Oct', 'Nov', 'Dec'
        ];

        const targetMonthName = monthNames[targetMonth - 1];

        if (!targetMonthName) {
            throw new Error(`Invalid month in date: ${dateValue}`);
        }

        // 3. Locate the field label and parent container
        const label = this.page.getByText(labelText, {
            exact: true
        });

        await expect(label).toBeVisible({
            timeout: 15000
        });

        // Capture the associated input ID before opening the calendar
        const inputId = await label.getAttribute('for');

        if (!inputId) {
            throw new Error(
                `Date input ID not found for ${labelText}`
            );
        }

        // Locate the hidden input using its associated ID
        const dateInput = this.page.locator(
            `input[id="${inputId}"]`
        );

        const fieldContainer = label.locator('xpath=..');

        // 4. Locate the calendar trigger
        const trigger = fieldContainer.locator(
            'div[role="button"][aria-label="Choose date"]'
        );

        await expect(trigger).toBeVisible({
            timeout: 15000
        });

        // Capture popup ID before opening calendar
        const popupId = await trigger.getAttribute('aria-controls');

        if (!popupId) {
            throw new Error(
                `Calendar popup ID not found for ${labelText}`
            );
        }

        await trigger.click();

        // Both dialogs share the same ID:
        // first = month/year selector
        // last  = calendar day view
        const dialogs = this.page.locator(
            `[role="dialog"][id="${popupId}"]`
        );

        const monthYearDialog = dialogs.first();

        await expect(monthYearDialog).toBeVisible({
            timeout: 15000
        });

        // =====================================================
        // 5. SELECT YEAR
        // =====================================================

        const yearList = monthYearDialog.getByRole('listbox', {
            name: 'Year'
        });

        const yearOptions = yearList.getByRole('option');

        let yearSelected = false;

        for (let attempt = 0; attempt < 30; attempt++) {
            const visibleYears = await yearOptions.allTextContents();

            const numericYears = visibleYears
                .map(year => Number(year.trim()))
                .filter(year => !Number.isNaN(year));

            if (numericYears.includes(targetYear)) {
                await yearList.getByRole('option', {
                    name: String(targetYear),
                    exact: true
                }).click();

                yearSelected = true;
                break;
            }

            if (numericYears.length === 0) {
                throw new Error('No year options found in calendar');
            }

            const minYear = Math.min(...numericYears);
            const maxYear = Math.max(...numericYears);

            if (targetYear < minYear) {
                await yearList.getByRole('button', {
                    name: 'Previous year'
                }).click();
            } else if (targetYear > maxYear) {
                await yearList.getByRole('button', {
                    name: 'Next year'
                }).click();
            }

            await this.page.waitForTimeout(200);
        }

        if (!yearSelected) {
            throw new Error(
                `Unable to select year ${targetYear} for ${labelText}`
            );
        }

        console.log(`DATE: Year selected - ${targetYear}`);

        // =====================================================
        // 6. SELECT MONTH
        // =====================================================

        const monthList = monthYearDialog.getByRole('listbox', {
            name: 'Month'
        });

        const monthOptions = monthList.getByRole('option');

        let monthSelected = false;

        for (let attempt = 0; attempt < 30; attempt++) {
            const visibleMonths = await monthOptions.allTextContents();

            const trimmedMonths = visibleMonths.map(month =>
                month.trim()
            );

            if (trimmedMonths.includes(targetMonthName)) {
                await monthList.getByRole('option', {
                    name: targetMonthName,
                    exact: true
                }).click();

                monthSelected = true;
                break;
            }

            const currentMonthText = await monthYearDialog
                .getByRole('button', {
                    name: 'Choose month and year'
                })
                .textContent();

            const currentMonthMatch = currentMonthText?.match(
                /([A-Za-z]+)\s+(\d{4})/
            );

            if (!currentMonthMatch) {
                throw new Error(
                    `Unable to determine current month in calendar for ${labelText}`
                );
            }

            const currentMonth = monthNames.indexOf(
                currentMonthMatch[1].substring(0, 3)
            );

            const targetMonthIndex = targetMonth - 1;

            // Navigate the month option window
            if (targetMonthIndex < currentMonth) {
                await monthList.getByRole('button', {
                    name: 'Previous month'
                }).click();
            } else if (targetMonthIndex > currentMonth) {
                await monthList.getByRole('button', {
                    name: 'Next month'
                }).click();
            }

            await this.page.waitForTimeout(200);
        }

        if (!monthSelected) {
            throw new Error(
                `Unable to select month ${targetMonthName} for ${labelText}`
            );
        }

        console.log(`DATE: Month selected - ${targetMonthName}`);

        // =====================================================
        // 7. SWITCH TO DAY VIEW
        // =====================================================

        const chooseDayButton = monthYearDialog.getByRole('button', {
            name: 'Choose day'
        });

        await expect(chooseDayButton).toBeVisible({
            timeout: 15000
        });

        await chooseDayButton.click();

        // =====================================================
        // 8. SELECT EXACT DATE
        // =====================================================

        const calendar = dialogs.last();

        const targetDateButton = calendar.locator(
            `button[data-day="${dateValue}"]`
        );

        await expect(targetDateButton).toBeVisible({
            timeout: 15000
        });

        await targetDateButton.click();

        // =====================================================
        // 9. VERIFY SELECTED DATE
        // =====================================================

        // Verify the hidden date input value, not the calendar trigger.
        // The trigger locator may become detached after calendar closes.
        await expect(dateInput).toHaveValue(dateValue, {
            timeout: 10000
        });

        console.log(
            `DATE: Successfully selected and verified ${dateValue} for ${labelText}`
        );
    }

    // =========================================================
    // TAX CONFIGURATION FORM
    // =========================================================

    async enterTaxCode(taxCode: string): Promise<void> {
        await this.fillElement(
            'taxConfiguration.form.taxCode',
            {
                type: 'label',
                value: 'Tax Code'
            },
            taxCode,
            [
                {
                    type: 'css',
                    value: 'input[name="taxCode"]'
                },
                {
                    type: 'placeholder',
                    value: 'Enter tax code'
                }
            ]
        );
    }

    async enterTaxRate(taxRate: string): Promise<void> {
        await this.fillElement(
            'taxConfiguration.form.taxRate',
            {
                type: 'label',
                value: 'Tax Rate (%)'
            },
            taxRate,
            [
                {
                    type: 'placeholder',
                    value: '14'
                }
            ]
        );
    }

    async selectUnderwriter(underwriter: string): Promise<void> {
        const dropdown = await this.getElement(
            'taxConfiguration.form.underwriter',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[1]'
            }
        );

        await this.selectDropdown(
            'taxConfiguration.form.underwriter',
            dropdown,
            underwriter
        );
    }

    async selectProduct(product: string): Promise<void> {
        const dropdown = await this.getElement(
            'taxConfiguration.form.product',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[2]'
            }
        );

        await this.selectDropdown(
            'taxConfiguration.form.product',
            dropdown,
            product
        );
    }

    async enterEffectiveFrom(date: string): Promise<void> {
        await this.selectDateFromCalendar(
            'Effective From',
            date
        );
    }

    async enterEffectiveTo(date: string): Promise<void> {
        await this.selectDateFromCalendar(
            'Effective To',
            date
        );
    }

    async selectStatus(status: string): Promise<void> {
        const dropdown = await this.getElement(
            'taxConfiguration.form.status',
            {
                type: 'xpath',
                value: '(//*[@role="combobox"])[3]'
            }
        );

        await this.selectDropdown(
            'taxConfiguration.form.status',
            dropdown,
            status
        );
    }

    async enterDescription(description: string): Promise<void> {
        await this.fillElement(
            'taxConfiguration.form.description',
            {
                type: 'label',
                value: 'Description'
            },
            description,
            [
                {
                    type: 'placeholder',
                    value: 'Optional notes'
                }
            ]
        );
    }

    // =========================================================
    // FILL COMPLETE TAX CONFIGURATION FORM
    // =========================================================

    async fillTaxConfigurationDetails(
        details: TaxConfigurationDetails
    ): Promise<void> {
        await this.enterTaxCode(details.taxCode);

        await this.enterTaxRate(details.taxRate);

        // Select Underwriter before Product
        await this.selectUnderwriter(details.underwriter);

        await this.selectProduct(details.product);

        await this.enterEffectiveFrom(details.effectiveFrom);

        if (details.effectiveTo.trim() !== '') {
            await this.enterEffectiveTo(details.effectiveTo);
        }

        await this.selectStatus(details.status);

        if (details.description.trim() !== '') {
            await this.enterDescription(details.description);
        }
    }

    // =========================================================
    // CREATE TAX CONFIGURATION
    // =========================================================

    async clickCreateTaxConfiguration(): Promise<void> {
        await this.clickElement(
            'taxConfiguration.form.create',
            {
                type: 'role',
                role: 'button',
                name: 'Create Tax Configuration'
            }
        );
    }

    // =========================================================
    // VERIFY CREATED TAX CONFIGURATION
    // =========================================================

    async verifyCreatedTaxConfiguration(
        taxCode: string
    ): Promise<void> {
        await expect(
            this.page.getByRole('heading', {
                name: 'Tax Configuration'
            })
        ).toBeVisible({ timeout: 15000 });

        const escapedTaxCode = taxCode.replace(
            /[.*+?^${}()|[\]\\]/g,
            '\\$&'
        );

        const createdRow = this.page
            .locator('table tbody tr')
            .filter({
                has: this.page.locator('td').filter({
                    hasText: new RegExp(`^${escapedTaxCode}$`)
                })
            });

        await expect(createdRow.first()).toBeVisible({
            timeout: 15000
        });

        console.log(
            `Successfully verified Tax Configuration: ${taxCode}`
        );
    }

    // =========================================================
    // CANCEL / BACK TO LIST
    // =========================================================

    async clickCancel(): Promise<void> {
        await this.clickElement(
            'taxConfiguration.form.cancel',
            {
                type: 'role',
                role: 'button',
                name: 'Cancel'
            }
        );
    }

    async clickBackToList(): Promise<void> {
        await this.clickElement(
            'taxConfiguration.form.backToList',
            {
                type: 'role',
                role: 'button',
                name: 'Back to List'
            }
        );
    }
}
