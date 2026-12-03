
import {
    When,
    Then,
    type DataTable
} from '@cucumber/cucumber';

import { expect } from '@playwright/test';
import type { CustomWorld } from '../support/world.ts';
import { QuotesPage } from '../pages/QuotesPage.ts';

// =========================================================
// HELPERS
// =========================================================

const policyholders = new WeakMap<CustomWorld, string>();

function getQuotesPage(world: CustomWorld): QuotesPage {
    if (!world.page) {
        throw new Error('Browser page is not initialized.');
    }

    return new QuotesPage(world.page);
}

function getPage(world: CustomWorld) {
    if (!world.page) {
        throw new Error('Browser page is not initialized.');
    }

    return world.page;
}

function getTableValues(dataTable: DataTable): Record<string, string> {
    return dataTable.rowsHash();
}

function normalizeOption(value: string): string {
    return value.replace(/([A-Za-z])\(/g, '$1 (');
}

function convertDateToInputFormat(date: string): string {
    let day: number;
    let month: number;
    let year: number;

    const isoMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const standardMatch = date.match(/^(\d{2})-(\d{2})-(\d{4})$/);

    if (isoMatch) {
        year = Number(isoMatch[1]);
        month = Number(isoMatch[2]);
        day = Number(isoMatch[3]);
    } else if (standardMatch) {
        day = Number(standardMatch[1]);
        month = Number(standardMatch[2]);
        year = Number(standardMatch[3]);
    } else {
        throw new Error(
            `Invalid date: ${date}. Expected DD-MM-YYYY or YYYY-MM-DD.`
        );
    }

    const parsedDate = new Date(Date.UTC(year, month - 1, day));

    if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
    ) {
        throw new Error(`Invalid calendar date: ${date}.`);
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// =========================================================
// NAVIGATION
// =========================================================

When(
    'I navigate to Policy Management and select Quotes module',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);
        await quotesPage.navigateToQuotes();
    }
);

// =========================================================
// QUOTES LIST
// =========================================================

When(
    'I click on New Quote',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.verifyQuotesList();
        await quotesPage.clickNewQuote();
    }
);

// =========================================================
// STEP 1: POLICYHOLDER DETAILS
// =========================================================

When(
    'I select the Policyholder details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        const policyholder = data['Policyholder/Lead'];

        if (!policyholder) {
            throw new Error('Policyholder/Lead value is missing.');
        }

        policyholders.set(this, policyholder);

        await quotesPage.selectPolicyholder(policyholder);
        await quotesPage.verifyPolicyholderSelected(policyholder);
    }
);

// =========================================================
// COMMON NEXT BUTTON
// =========================================================

When(
    'I click on Next',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.clickNext();
    }
);

// =========================================================
// STEP 2: PRODUCT CATEGORY
// =========================================================

When(
    'I select the Product Category details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        await quotesPage.selectProductCategory(
            normalizeOption(data['Main Category']),
            normalizeOption(data['Sub Category']),
            normalizeOption(data['Product Group'])
        );
    }
);

// =========================================================
// STEP 3: PRODUCT DETAILS
// =========================================================

When(
    'I select the Product Details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        const underwriter = data['Underwriter'];

        if (!underwriter) {
            throw new Error(
                'Underwriter value is missing.'
            );
        }

        await quotesPage.selectUnderwriter(underwriter);
    }
);

// =========================================================
// SHORT TERM PRODUCT SELECTION
// =========================================================

When(
    'I select the Short Term Product {string} with description {string}',
    async function (
        this: CustomWorld,
        productName: string,
        description: string
    ) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.selectShortTermProduct(
            productName,
            description
        );
    }
);

// =========================================================
// LONG TERM PRODUCT SELECTION
// =========================================================

When(
    'I select the Long Term Product {string}',
    async function (
        this: CustomWorld,
        productName: string
    ) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.selectLongTermProduct(productName);
    }
);

// =========================================================
// COVERAGE DETAILS
// =========================================================

When(
    'I click on "+ Add Coverage"',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.addCoverage();
    }
);

When(
    'I select the Coverage Details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        await quotesPage.selectCoverage(data['Coverage']);

        await quotesPage.enterCoverageDescription(
            data['Description']
        );

        await quotesPage.enterSumInsured(
            data['Sum Insured']
        );

        await quotesPage.verifyCoverageAdded(data['Coverage']);
    }
);

// =========================================================
// STEP 4: ADDITIONAL BENEFITS - SHORT TERM
// =========================================================

When(
    'I select the {string} benefit',
    async function (
        this: CustomWorld,
        benefit: string
    ) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.selectAdditionalBenefit(benefit);
    }
);

When(
    'I click on "+ Add Custom Benefit"',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.addCustomBenefit();
    }
);

When(
    'I add Custom Benefit {int}',
    async function (
        this: CustomWorld,
        index: number,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        await quotesPage.enterCustomBenefit(
            index,
            data['Benefit Name'],
            data['Benefit Description'],
            data['Benefit Condition']
        );
    }
);

// =========================================================
// STEP 5: PAYMENT SETTINGS
// =========================================================

// =========================================================
// STEP 5: PAYMENT SETTINGS - SHORT TERM
// =========================================================

When(
    'I select the Short Term Payment Settings',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        await quotesPage.selectShortTermPaymentFrequency(
            data['Payment Frequency']
        );
    }
);

// =========================================================
// STEP 5: PAYMENT SETTINGS - LONG TERM
// =========================================================

When(
    'I select the Long Term Payment Settings',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        await quotesPage.selectPaymentFrequency(
            data['Payment Frequency']
        );

    }
);


// =========================================================
// FUNERAL COVER - LONG TERM
// =========================================================

// PRINCIPAL MEMBER

When(
    'I add Principal Member details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        const dateOfBirth = data['Date of Birth'];
        const benefitOption = data['Benefit Option'];
        const premiumBasisValue = data['Premium Basis'];

        if (!dateOfBirth || !benefitOption || !premiumBasisValue) {
            throw new Error(
                'Principal Member details are incomplete.'
            );
        }

        // 1. Principal Member Date of Birth
        await quotesPage.enterPrincipalDateOfBirth(
            convertDateToInputFormat(dateOfBirth)
        );

        // 2. Benefit Option
        await quotesPage.selectFuneralBenefitOption(
            benefitOption
        );

        // 3. Premium Basis
        await quotesPage.selectPremiumBasis(
            premiumBasisValue
        );
    }
);

// =========================================================
// ADD FAMILY MEMBERS
// =========================================================

When(
    'I click on "+ Spouse"',
    async function (this: CustomWorld) {
        await getQuotesPage(this).addFamilyMember('Spouse');
    }
);

When(
    'I click on "+ Child"',
    async function (this: CustomWorld) {
        await getQuotesPage(this).addFamilyMember('Child');
    }
);

When(
    'I click on "+ Parent \\/ Parent-in-Law"',
    async function (this: CustomWorld) {
        await getQuotesPage(this).addFamilyMember(
            'Parent / Parent-in-Law'
        );
    }
);

When(
    'I click on "+ Extended Family"',
    async function (this: CustomWorld) {
        await getQuotesPage(this).addFamilyMember('Extended Family');
    }
);

// =========================================================
// FAMILY MEMBER DETAILS
// =========================================================

// SPOUSE

When(
    'I add Spouse details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        // 1. Full Name
        await quotesPage.enterFamilyMemberName(
            1,
            data['Full Name']
        );

        // 2. Date of Birth
        await quotesPage.enterFamilyMemberDateOfBirth(
            1,
            convertDateToInputFormat(data['Date of Birth'])
        );

        // 3. Relationship
        await quotesPage.selectFamilyMemberRelationship(
            'Spouse',
            data['Relationship']
        );
    }
);

// CHILD

When(
    'I add Child details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        // 1. Full Name
        await quotesPage.enterFamilyMemberName(
            2,
            data['Full Name']
        );

        // 2. Date of Birth
        await quotesPage.enterFamilyMemberDateOfBirth(
            2,
            convertDateToInputFormat(data['Date of Birth'])
        );

        // 3. Relationship
        await quotesPage.selectFamilyMemberRelationship(
            'Child',
            data['Relationship']
        );
    }
);

// CHILD CHECKBOX

When(
    'I select the "Full-time student" checkbox',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.selectChildStudentStatus();
    }
);

// PARENT / PARENT-IN-LAW

When(
    'I add Parent details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        // 1. Full Name
        await quotesPage.enterFamilyMemberName(
            3,
            data['Full Name']
        );

        // 2. Date of Birth
        await quotesPage.enterFamilyMemberDateOfBirth(
            3,
            convertDateToInputFormat(data['Date of Birth'])
        );

        // 3. Relationship
        await quotesPage.selectFamilyMemberRelationship(
            'Parent / Parent-in-Law',
            data['Relationship']
        );

        // 4. Cover Option
        await quotesPage.selectFamilyMemberCoverOption(
            6,
            data['Cover Option']
        );
    }
);

// EXTENDED FAMILY

When(
    'I add Extended Family details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const data = getTableValues(dataTable);

        // 1. Full Name
        await quotesPage.enterFamilyMemberName(
            4,
            data['Full Name']
        );

        // 2. Date of Birth
        await quotesPage.enterFamilyMemberDateOfBirth(
            4,
            convertDateToInputFormat(data['Date of Birth'])
        );

        // 3. Relationship
        await quotesPage.selectFamilyMemberRelationship(
            'Extended Family',
            data['Relationship']
        );

        // 4. Cover Option
        await quotesPage.selectFamilyMemberCoverOption(
            7,
            data['Cover Option']
        );
    }
);

// =========================================================
// OPTIONAL BENEFITS - LONG TERM
// =========================================================

When(
    'I select Optional Benefits',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const rows = dataTable.hashes();

        for (const row of rows) {
            const benefit = row['Benefit'];

            const members = row['Covered Members']
                .split(',')
                .map(member => member.trim());

            for (const member of members) {
                await quotesPage.selectOptionalFuneralBenefit(
                    benefit,
                    member
                );
            }
        }
    }
);

// =========================================================
// RATING DETAILS - SHORT TERM ONLY
// =========================================================

When(
    'I enter the Rating details',
    async function (
        this: CustomWorld,
        dataTable: DataTable
    ) {
        const quotesPage = getQuotesPage(this);
        const rows = dataTable.hashes();

        let rateIndex = 0;

        for (const row of rows) {
            if (row['Field'] === 'Rate (%)') {
                rateIndex++;

                if (rateIndex === 1) {
                    await quotesPage.enterCoverageRate(
                        row['Value']
                    );
                } else if (rateIndex === 2) {
                    await quotesPage.enterOverallRate(
                        row['Value']
                    );
                } else {
                    throw new Error(
                        `Unexpected number of Rate (%) entries: ${rateIndex}`
                    );
                }
            }
        }
    }
);

// =========================================================
// REVIEW AND CALCULATE PREMIUM
// =========================================================

When(
    'I review the quote details and calculated premium',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);
        const page = getPage(this);

        await quotesPage.verifyReviewDetails();

        const calculateButton = page.getByRole('button', {
            name: 'Calculate Premium'
        });

        if (await calculateButton.isVisible().catch(() => false)) {
            await quotesPage.clickCalculatePremium();
        }

        await quotesPage.verifyPremiumCalculated();
    }
);



When(
    'I review the Long Term quote details',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.verifyLongTermReviewDetails();
    }
);


// =========================================================
// CREATE QUOTE
// =========================================================

When(
    'I click on Create Quote',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.clickCreateQuote();
    }
);

// =========================================================
// VERIFY CREATED QUOTE
// =========================================================

Then(
    'I should see the created Quote in the Quotes list',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);
        const policyholder = policyholders.get(this);

        if (!policyholder) {
            throw new Error(
                'Policyholder was not stored for quote verification.'
            );
        }

        await quotesPage.verifyCreatedQuote(policyholder);
    }
);

// =========================================================
// EDIT QUOTE
// =========================================================

When(
    'I edit the created Quote',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);
        const policyholder = policyholders.get(this);

        if (!policyholder) {
            throw new Error(
                'Policyholder was not stored for quote editing.'
            );
        }

        await quotesPage.clickEditQuote(policyholder);
    }
);

When(
    'I verify the Quote details in the Edit Quote page',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.verifyEditQuotePage();
    }
);

// =========================================================
// DOWNLOAD QUOTE
// =========================================================

When(
    'I click on Download Quote',
    async function (this: CustomWorld) {
        const page = getPage(this);

        const downloadPromise = page.waitForEvent('download');

        const downloadButton = page.getByRole('button', {
            name: /Download Quote/i
        });

        await expect(downloadButton).toBeVisible({
            timeout: 15000
        });

        await downloadButton.click();

        const download = await downloadPromise;

        expect(download.suggestedFilename()).toBeTruthy();

        console.log(
            `Quote downloaded successfully: ${download.suggestedFilename()}`
        );
    }
);

Then(
    'the Quote document should be downloaded successfully',
    async function () {
        console.log('Quote document download verified successfully.');
    }
);

// =========================================================
// BACK TO QUOTES LIST
// =========================================================

When(
    'I click on Back to List',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.clickBackToList();
    }
);

Then(
    'I should be redirected to the Quotes list page',
    async function (this: CustomWorld) {
        const quotesPage = getQuotesPage(this);

        await quotesPage.verifyQuotesList();
    }
);
