var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var vows = require('vows');

// Exercise the JavaScript embedded in the Python plugin without a browser.
var source = fs.readFileSync(path.join(__dirname, '../mpld3/plugins.py'), 'utf8');
var plugin = source.split('class PointHTMLTooltip(PluginBase):')[1];
var javascript = plugin.split('JAVASCRIPT = """')[1].split('"""')[0];

function click(targets, index) {
    var Plugin, callbacks = {}, opened = [];
    var selection = {
        on: function(name, handler) {
            callbacks[name] = handler;
            return this;
        }
    };
    var tooltip = {
        append: function() { return this; },
        attr: function() { return this; },
        style: function() { return this; }
    };
    vm.runInNewContext(javascript, {
        mpld3: {
            register_plugin: function(name, ctor) { Plugin = ctor; },
            Plugin: function(fig, props) { this.props = props; },
            get_element: function() {
                return {elements: function() { return selection; }};
            }
        },
        d3: {select: function() { return tooltip; }},
        window: {open: function(url, target) { opened.push([url, target]); }}
    });
    new Plugin({}, {id: 'point', labels: ['label'], targets: targets}).draw();
    callbacks['mousedown.callout'](null, index);
    return opened;
}

vows.describe('PointHTMLTooltip optional targets').addBatch({
    'click handling': {
        'does nothing when targets is null': function() {
            assert.deepEqual(click(null, 0), []);
        },
        'does nothing when targets is undefined': function() {
            assert.deepEqual(click(undefined, 0), []);
        },
        'does nothing when the target is missing': function() {
            assert.deepEqual(click([], 0), []);
        },
        'does nothing when an individual target is null': function() {
            assert.deepEqual(click([null], 0), []);
        },
        'still opens a supplied URL': function() {
            assert.deepEqual(click(['https://example.com'], 0),
                             [['https://example.com', '_blank']]);
        }
    }
}).export(module);
