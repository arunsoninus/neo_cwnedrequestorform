/*global QUnit*/

sap.ui.define([
	"nus/edu/sg/cwsnedapwrequest/controller/RequestHistory.controller"
], function (Controller) {
	"use strict";

	QUnit.module("RequestHistory Controller");

	QUnit.test("I should test the RequestHistory controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});